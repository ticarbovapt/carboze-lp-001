import type { Metadata } from "next";
import HomeLP from "@/components/lovable/home/HomeLP";

export const metadata: Metadata = {
  title: "CarboZé — O único otimizador molecular para o combustível brasileiro",
  description:
    "A gasolina da bomba tem etanol. O diesel tem biodiesel. O CarboZé age na estrutura molecular do combustível, a cada abastecimento, antes do dano acontecer.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return <HomeLP />;
}
