import { NextResponse } from "next/server";
import { callRpc } from "@/lib/supabase";
import { enviarWhatsApp } from "@/lib/evolution";
import { mensagemFeedback } from "@/lib/disparoMensagens";

export const dynamic = "force-dynamic";

// Envia a mensagem da campanha para UM número (o seu), para conferir
// como ela chega antes de iniciar o disparo.
export async function POST(req: Request) {
  let b: { senha?: string; campanha?: string; telefone?: string; nome?: string };
  try {
    b = (await req.json()) as typeof b;
  } catch {
    return NextResponse.json({ ok: false, erro: "corpo" }, { status: 400 });
  }
  let tel = (b.telefone ?? "").replace(/\D/g, "");
  if (tel.length === 10 || tel.length === 11) tel = `55${tel}`;
  if (!b.senha || !b.campanha || tel.length < 12) {
    return NextResponse.json({ ok: false, erro: "dados" }, { status: 400 });
  }

  try {
    const auth = await callRpc<{ ok: boolean }>("disparo_listar", {
      p_campanha: b.campanha,
      p_senha: b.senha,
    });
    if (!auth?.ok) return NextResponse.json({ ok: false, erro: "senha" }, { status: 401 });
  } catch {
    return NextResponse.json({ ok: false, erro: "banco" }, { status: 502 });
  }

  const envio = await enviarWhatsApp(tel, mensagemFeedback(b.nome || "Teste", tel), {
    digitandoMs: 3000,
  });
  return NextResponse.json({ ok: envio.ok, envio });
}
