import { NextResponse } from "next/server";
import { callRpc } from "@/lib/supabase";
import { normalizarCelular, normalizarNome } from "@/lib/telefoneBR";

export const dynamic = "force-dynamic";

type Resp = { ok: boolean; erro?: string; token?: string };

// Cadastro da promo. Valida aqui (DDD real, celular com 9 dígitos) e de novo
// no banco. Mesmo telefone devolve o mesmo cadastro: 1 participação por número.
// Ponto de entrada para a futura validação por código (SMS/WhatsApp).
export async function POST(req: Request) {
  let b: { nome?: string; telefone?: string };
  try {
    b = (await req.json()) as { nome?: string; telefone?: string };
  } catch {
    return NextResponse.json({ ok: false, erro: "corpo" }, { status: 400 });
  }

  const nome = normalizarNome(b.nome ?? "");
  if (!nome) return NextResponse.json({ ok: false, erro: "nome" }, { status: 400 });
  const telefone = normalizarCelular(b.telefone ?? "");
  if (!telefone) return NextResponse.json({ ok: false, erro: "telefone" }, { status: 400 });

  try {
    const r = await callRpc<Resp>("promo_cadastrar", { p_nome: nome, p_telefone: telefone });
    return NextResponse.json(r?.ok ? { ok: true, token: r.token } : { ok: false, erro: r?.erro ?? "erro" });
  } catch {
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }
}
