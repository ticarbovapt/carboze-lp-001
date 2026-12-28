import type { Metadata } from "next";
import HomeLP from "@/components/lovable/home/HomeLP";
import { CAMPANHA_TV } from "@/lib/constants";

// A LP da home para quem vem do comercial da TV Ponta Negra (QR /q/tv ou
// digitando carboze.com.br/tv). Mesma página; só o checkout muda, para levar
// utm_campaign=tv-ponta-negra até o pedido.
export const metadata: Metadata = {
  title: "CarboZé — O único otimizador molecular para o combustível brasileiro",
  description:
    "A gasolina da bomba tem etanol. O diesel tem biodiesel. O CarboZé age na estrutura molecular do combustível, a cada abastecimento, antes do dano acontecer.",
  // Conteúdo igual ao da home: o Google indexa só a home.
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function TvPage() {
  return <HomeLP checkoutMoto="/checkoutsache-tv" checkoutCarro="/checkoutpack100-tv" campanha={CAMPANHA_TV} />;
}
