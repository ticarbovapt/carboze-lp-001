import { NextResponse } from "next/server";
import { callRpc } from "@/lib/supabase";
import { verificarNumeros } from "@/lib/evolution";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Listar = {
  ok: boolean;
  linhas?: { telefone: string; whatsapp: string | null }[];
};

const LOTE = 20;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Confere, em lotes pequenos, quais números da campanha têm WhatsApp.
// Só consulta quem ainda não foi verificado.
export async function POST(req: Request) {
  let b: { senha?: string; campanha?: string };
  try {
    b = (await req.json()) as { senha?: string; campanha?: string };
  } catch {
    return NextResponse.json({ ok: false, erro: "corpo" }, { status: 400 });
  }
  if (!b.senha || !b.campanha) {
    return NextResponse.json({ ok: false, erro: "dados" }, { status: 400 });
  }

  let lista: Listar;
  try {
    lista = await callRpc<Listar>("disparo_listar", { p_campanha: b.campanha, p_senha: b.senha });
  } catch {
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }
  if (!lista?.ok) return NextResponse.json({ ok: false, erro: "senha" }, { status: 401 });

  const pendentes = (lista.linhas ?? []).filter((l) => !l.whatsapp).map((l) => l.telefone);
  let ok = 0;
  let naoExiste = 0;

  for (let i = 0; i < pendentes.length; i += LOTE) {
    const lote = pendentes.slice(i, i + LOTE);
    const r = await verificarNumeros(lote);
    if (!r.ok || !r.resultados) {
      console.error("[disparos] verificação falhou", r);
      return NextResponse.json(
        { ok: false, erro: "evolution", detalhe: r.erro ?? r.status, verificados: ok + naoExiste },
        { status: 502 },
      );
    }
    const itens = r.resultados.map((x) => ({
      telefone: x.numero,
      whatsapp: x.existe ? "ok" : "nao_existe",
      numero_wa: x.numeroWa,
    }));
    ok += itens.filter((x) => x.whatsapp === "ok").length;
    naoExiste += itens.filter((x) => x.whatsapp === "nao_existe").length;
    try {
      await callRpc("disparo_set_whatsapp", {
        p_campanha: b.campanha,
        p_itens: itens,
        p_senha: b.senha,
      });
    } catch {
      return NextResponse.json({ ok: false, erro: "banco", verificados: ok + naoExiste }, { status: 502 });
    }
    if (i + LOTE < pendentes.length) await esperar(1500);
  }

  return NextResponse.json({ ok: true, verificados: ok + naoExiste, com_whatsapp: ok, sem_whatsapp: naoExiste });
}
