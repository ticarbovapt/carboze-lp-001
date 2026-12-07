import type { Metadata } from "next";
import LovableHeader from "@/components/LovableHeader";
import PromoForm from "./PromoForm";

export const metadata: Metadata = {
  title: "Roleta de prêmios",
  description: "Cadastre seu nome e WhatsApp e gire a roleta CarboZé.",
  robots: { index: false, follow: false },
};

export default function PromoPage() {
  return (
    <>
      <LovableHeader hideNav />
      <PromoForm />
    </>
  );
}
