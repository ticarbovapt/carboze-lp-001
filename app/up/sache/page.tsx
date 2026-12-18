import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaginaRoleta from "@/components/roleta/PaginaRoleta";
import { ROLETA } from "@/lib/constants";

export const metadata: Metadata = {
  title: "CarboZé — Sua oferta de cliente",
  description:
    "Oferta para quem acabou de comprar: 20% off no kit, compra nova e opcional.",
  robots: { index: false, follow: false },
};

/**
 * O /up de quem comprou sachê. É a URL da página de upsell do sachê na Payt:
 * caminho próprio em vez de `?p=sache`, porque a Payt acrescenta parâmetros
 * na URL e uma query já existente poderia sair quebrada.
 */
export default function UpSachePage() {
  if (!ROLETA.enabled) redirect("/upsell");

  return <PaginaRoleta produto="sache" />;
}
