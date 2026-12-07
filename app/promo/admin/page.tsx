import type { Metadata } from "next";
import PromoAdminClient from "./PromoAdminClient";

export const metadata: Metadata = {
  title: { absolute: "Painel — Promo CarboZé" },
  robots: { index: false, follow: false },
};

export default function PromoAdminPage() {
  return <PromoAdminClient />;
}
