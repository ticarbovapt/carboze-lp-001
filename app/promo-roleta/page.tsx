import type { Metadata } from "next";
import LovableHeader from "@/components/LovableHeader";
import PromoRoletaClient from "./PromoRoletaClient";

export const metadata: Metadata = {
  title: "Roleta de prêmios",
  robots: { index: false, follow: false },
};

export default function PromoRoletaPage() {
  return (
    <>
      <LovableHeader hideNav />
      <PromoRoletaClient />
    </>
  );
}
