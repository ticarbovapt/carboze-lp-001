import { NextResponse } from "next/server";
import { callRpc } from "@/lib/supabase";
import { enviarWhatsApp } from "@/lib/evolution";
import { mensagemFeedback } from "@/lib/disparoMensagens";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Ritmo pensado para não parecer disparo em massa:
//  - 1 mensagem por execução (o cron roda a cada minuto)
//  - intervalo aleatório entre mensagens + atraso aleatório dentro do minuto
//  - "digitando…" antes de cada mensagem
//  - pausa maior a cada LOTE mensagens
// O horário permitido (seg–sáb, 9h–19h) e a parada após 3 erros seguidos
// ficam no banco (disparo_proximo / disparo_resultado).
const INTERVALO_SEG: [number, number] = [40, 100];
const LOTE = 20;
const PAUSA_LOTE_SEG: [number, number] = [300, 600];
const ATRASO_INICIAL_MS: [number, number] = [0, 20000];
const DIGITANDO_MS: [number, number] = [4000, 7000];

type Proximo = {
  ok: boolean;
  erro?: string;
  motivo?: string;
  campanha?: string;
  telefone?: string;
  numero_wa?: string | null;
  nome?: string;
  enviadas_lote?: number;
};

const sorteio = ([min, max]: [number, number]) => Math.round(min + Math.random() * (max - min));
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Vercel Cron envia  Authorization: Bearer <CRON_SECRET>  (mesmo segredo dos lembretes).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, erro: "cron_secret_ausente" }, { status: 500 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, erro: "nao_autorizado" }, { status: 401 });
  }

  let prox: Proximo;
  try {
    prox = await callRpc<Proximo>("disparo_proximo", { p_secret: secret });
  } catch (e) {
    console.error("[disparos] erro ao buscar próximo", e);
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }
  if (!prox?.ok || !prox.telefone || !prox.campanha) {
    return NextResponse.json(prox ?? { ok: false });
  }

  await esperar(sorteio(ATRASO_INICIAL_MS));

  const texto = mensagemFeedback(prox.nome ?? "", prox.telefone);
  const envio = await enviarWhatsApp(prox.numero_wa || prox.telefone, texto, {
    digitandoMs: sorteio(DIGITANDO_MS),
  });

  const enviadas = (prox.enviadas_lote ?? 0) + (envio.ok ? 1 : 0);
  const gap =
    envio.ok && enviadas % LOTE === 0 ? sorteio(PAUSA_LOTE_SEG) : sorteio(INTERVALO_SEG);

  try {
    await callRpc("disparo_resultado", {
      p_secret: secret,
      p_campanha: prox.campanha,
      p_telefone: prox.telefone,
      p_ok: envio.ok,
      p_erro: envio.ok ? null : `${envio.status ?? ""} ${envio.erro ?? ""}`.trim(),
      p_gap_seg: gap,
    });
  } catch (e) {
    console.error("[disparos] enviou mas não registrou", { telefone: prox.telefone, e });
  }

  if (!envio.ok) console.error("[disparos] falha no envio", { telefone: prox.telefone, envio });
  return NextResponse.json({ ok: true, enviado: envio.ok, proximo_em_seg: gap });
}
