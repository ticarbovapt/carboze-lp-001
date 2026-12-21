import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaginaRoleta from "@/components/roleta/PaginaRoleta";
import { ROLETA } from "@/lib/constants";

export const metadata: Metadata = {
  title: "CarboZé — Sua oferta de cliente",
  description:
    "Oferta para quem acabou de comprar: 20% off no kit, compra nova e opcional.",
  // Etapa de funil, atrás da compra: não indexar.
  robots: { index: false, follow: false },
};

export default function UpPage() {
  // Roleta desligada: manda para o upsell direto, que entrega o mesmo desconto
  // sem a roda. Nunca 404 — este link vai em snippet de pós-compra e some do
  // nosso controle assim que é publicado.
  if (!ROLETA.enabled) redirect("/upsell");

  return <PaginaRoleta produto="pack" />;
}
