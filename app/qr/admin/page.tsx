import type { Metadata } from "next";
import QrAdminClient from "./QrAdminClient";

export const metadata: Metadata = {
  title: { absolute: "Painel — QR codes CarboZé" },
  robots: { index: false, follow: false },
};

export default function QrAdminPage() {
  return <QrAdminClient />;
}
