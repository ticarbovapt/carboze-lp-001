import { NextResponse } from "next/server";
import { callRpc } from "@/lib/supabase";
import { enviarWhatsApp, enviarImagemWhatsApp } from "@/lib/evolution";
import { calcularChances, sortear, type Modo, type PremioEstado } from "@/lib/roletaChances";

export const dynamic = "force-dynamic";

type Prep = {
  ok: boolean;
  erro?: string;
  extra?: boolean;
  modo?: Modo;
  ritmo?: number;
  horas_restantes?: number;
  progresso?: number;
  premios?: PremioEstado[];
};
type Reg = {
  ok: boolean;
  erro?: string;
  tipo?: string;
  premio?: string;
  codigo?: string;
  nome?: string;
  telefone?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function msgVale(nome: string, codigo: string) {
  const pn = nome.trim().split(/\s+/)[0] || nome.trim();
  return `🎉 Parabéns, ${pn}! Você ganhou um *VALE-COMBUSTÍVEL de 5 litros*!

Seu código: *${codigo}*

Apresente este voucher (imagem acima, com o QR Code) no posto para retirar. 💙`;
}

// O giro da promo. Quem decide o prêmio é este servidor: o navegador só manda
// o token do cadastro e anima a roda até o resultado que voltar daqui. As
// funções do banco que sorteiam/registram exigem o CRON_SECRET, que só o
// servidor tem.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, erro: "config" }, { status: 500 });

  let b: { token?: string };
  try {
    b = (await req.json()) as { token?: string };
  } catch {
    return NextResponse.json({ ok: false, erro: "corpo" }, { status: 400 });
  }
  const token = b.token ?? "";
  if (!UUID.test(token)) return NextResponse.json({ ok: false, erro: "token" }, { status: 400 });

  let prep: Prep;
  try {
    prep = await callRpc<Prep>("promo_preparar", { p_token: token, p_secret: secret });
  } catch {
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }
  if (!prep?.ok) return NextResponse.json({ ok: false, erro: prep?.erro ?? "erro" });

  const extra = !!prep.extra;
  const chances = calcularChances(prep.premios ?? [], {
    extra,
    modo: prep.modo ?? "auto",
    ritmo: Number(prep.ritmo ?? 0),
    horasRestantes: Number(prep.horas_restantes ?? 0),
    progresso: Number(prep.progresso ?? 0),
  });
  let slug = sortear(chances);

  const registrar = (s: string) =>
    callRpc<Reg>("promo_registrar", { p_token: token, p_slug: s, p_extra: extra, p_secret: secret });

  let reg: Reg;
  try {
    reg = await registrar(slug);
    // Se o prêmio acabou entre preparar e registrar, vira "Não foi dessa vez".
    if (!reg?.ok && (reg?.erro === "sem_estoque" || reg?.erro === "sem_codigos")) {
      slug = "nada";
      reg = await registrar("nada");
    }
  } catch {
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }
  if (!reg?.ok) return NextResponse.json({ ok: false, erro: reg?.erro ?? "erro" });

  // Vale → voucher no WhatsApp (imagem; se falhar, texto).
  if (reg.tipo === "vale" && reg.codigo && reg.telefone) {
    const legenda = msgVale(reg.nome ?? "", reg.codigo);
    const url = `https://www.carboze.com.br/vouchers/${reg.codigo}.png`;
    try {
      const envio = await enviarImagemWhatsApp(reg.telefone, url, legenda);
      if (!envio.ok) {
        console.error("[promo] voucher (imagem) falhou; mandando texto", envio);
        await enviarWhatsApp(reg.telefone, legenda);
      }
    } catch (e) {
      console.error("[promo] erro ao enviar voucher", e);
      try {
        await enviarWhatsApp(reg.telefone, legenda);
      } catch {
        /* ignora */
      }
    }
  }

  return NextResponse.json({ ok: true, slug, tipo: reg.tipo, premio: reg.premio, codigo: reg.codigo, extra });
}
