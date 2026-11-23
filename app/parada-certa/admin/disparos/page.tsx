import type { Metadata } from "next";
import DisparosClient from "./DisparosClient";

export const metadata: Metadata = {
  title: { absolute: "Disparos — Ação Parada Certa" },
  robots: { index: false, follow: false },
};

export default function DisparosPage() {
  return <DisparosClient />;
}
