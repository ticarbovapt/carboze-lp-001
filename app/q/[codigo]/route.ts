import { after, NextResponse, type NextRequest } from "next/server";
import { QR_CODIGOS } from "@/lib/constants";
import { callRpc } from "@/lib/supabase";

/**
 * Destino de todo QR rastreável: carboze.com.br/q/<codigo>.
 *
 * Responde na hora com o redirecionamento (a pessoa não espera o banco) e
 * registra a leitura depois, com `after`. Pré-visualização de link (WhatsApp,
 * Facebook, robôs) não conta como leitura. Código desconhecido vai para a
 * home — um QR impresso nunca pode dar 404.
 */
export const dynamic = "force-dynamic";

const ROBO = /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|preview|embedly|curl|wget|python|headless/i;

export async function GET(req: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toLowerCase();
  const qr = QR_CODIGOS[codigo];
  if (!qr) return NextResponse.redirect(new URL("/", req.url), 307);

  const destino = new URL(qr.destino, req.url);
  for (const [k, v] of Object.entries(qr.utm)) destino.searchParams.set(k, v);

  const ua = req.headers.get("user-agent") ?? "";
  if (!ROBO.test(ua)) {
    after(() =>
      callRpc("qr_registrar", { p_codigo: codigo, p_ua: ua.slice(0, 300) }).catch(() => {
        // Sem a tabela (SQL ainda não rodado) ou banco fora: o redirecionamento já foi.
      }),
    );
  }

  return NextResponse.redirect(destino, 307);
}
