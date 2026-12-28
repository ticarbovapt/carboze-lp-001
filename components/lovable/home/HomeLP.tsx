import LovableHeader from "@/components/LovableHeader";
import HeroInfluencer from "@/components/lovable/influencer/HeroInfluencer";
import ProductPickerJean from "@/components/lovable/influencer/jean/ProductPickerJean";
import ScienceSectionJean from "@/components/lovable/influencer/jean/ScienceSectionJean";
import HowToUseJean from "@/components/lovable/influencer/jean/HowToUseJean";
import UnboxingJean from "@/components/lovable/influencer/jean/UnboxingJean";
import DepoimentosJean from "@/components/lovable/influencer/jean/DepoimentosJean";
import CTAFinalInfluencer from "@/components/lovable/influencer/CTAFinalInfluencer";
import FAQInstitucional from "@/components/lovable/institucional/FAQInstitucional";
import StickyPriceBar from "@/components/lovable/StickyPriceBar";
import FloatingWhatsApp from "@/components/lovable/FloatingWhatsApp";
import SacSection from "@/components/lovable/SacSection";
import ExitOfferGate from "@/components/lovable/ExitOfferGate";
import ProblemHome from "@/components/lovable/home/ProblemHome";
import BeneficiosHome from "@/components/lovable/home/BeneficiosHome";


// Carrossel do hero — só packshots de produto (sem foto de campanha)
const heroCarousel = [
  { desktop: "/hero-bg.webp", mobile: "/LP_SACHE_MOBILE.webp" },
  { desktop: "/cz-pack100-hero-bg.webp", mobile: "/CARBOZE_PACK_MOBILE.webp" },
];

type Props = {
  /**
   * Rotas de checkout. A home usa as próprias (sem UTM de campanha); uma
   * página de campanha que reusa esta LP (ex.: /tv) passa as dela, que levam
   * a campanha até o pedido na Payt.
   * Sem interstitial: o upsell roda depois do pagamento, onde a oferta soma ao
   * ticket em vez de substituir.
   */
  checkoutMoto?: string;
  checkoutCarro?: string;
  /** Campanha da página (ex.: "tv-ponta-negra"): vai no link do popup de saída. */
  campanha?: string;
};

/** A LP da home, reaproveitável por páginas de campanha. */
export default function HomeLP({
  checkoutMoto = "/checkoutsache",
  checkoutCarro = "/checkoutpack100",
  campanha,
}: Props) {

  return (
    <main>
      {/* Sem <link rel="preload"> do hero: ele apontava para a arte de DESKTOP
          e no celular gastava prioridade alta numa imagem que nunca era
          pintada. Quem prioriza agora é o <picture> do HeroBgPicture, que
          escolhe a arte certa por breakpoint e marca a 1ª com fetchPriority. */}
      <LovableHeader
        checkoutHref="#escolha-produto"
        ctaLabel="Escolher Produto"
      />

      {/* Hero — gancho de economia + carrossel de produto */}
      <HeroInfluencer
        hideLogo
        bgImage="/hero-bg.webp"
        mobileBgImage="/LP_SACHE_MOBILE.webp"
        carousel={heroCarousel}
        headline={
          <>
            O produto que faz você{" "}
            <span className="text-limao">gastar menos.</span>
          </>
        }
        subtitle="Trata o combustível a cada abastecimento — mais economia, menos manutenção."
        ctaLabel="QUERO GASTAR MENOS"
        ctaHref="#escolha-produto"
        mobileSubtitle="Kit 10 sachês por R$ 59,90 · entrega em todo Brasil"
      />

      {/* Produto + dosagem — preço e checkout na 2ª dobra */}
      <ProductPickerJean motoHref={checkoutMoto} carroHref={checkoutCarro} />

      {/* Diagnóstico → método: bloco escuro contínuo */}
      <ProblemHome />

      <div className="bg-verde-escuro">
        <hr className="border-white/8 max-w-6xl mx-auto" />
      </div>

      {/* Ciência — a VSL do VTurb é o padrão da seção (VSL_VTURB em constants) */}
      <ScienceSectionJean />

      {/* Benefícios: bolso + planeta (fusão) */}
      <BeneficiosHome />

      {/* Modo de uso */}
      <HowToUseJean />

      {/* Unboxing — prova na prática */}
      <UnboxingJean />

      {/* Depoimentos — prova social */}
      <DepoimentosJean />

      {/* FAQ — quebra de objeção + conteúdo indexável */}
      <FAQInstitucional />

      {/* Fale com o SAC + atalho para a política de frete */}
      <SacSection />

      {/* CTA Final — id p/ o sticky saber onde parar */}
      <div id="cta-final-section">
        <CTAFinalInfluencer
          motoHref={checkoutMoto}
          carroHref={checkoutCarro}
          motoLabel="Quero economizar na moto"
          carroLabel="Quero economizar no carro"
        />
      </div>

      {/* Sticky de compra — o frete grátis mora dentro dela (sem pill separado) */}
      <StickyPriceBar variant="ambos" motoHref={checkoutMoto} carroHref={checkoutCarro} />
      <FloatingWhatsApp />

      {/* Some via CSS enquanto a sticky está na tela */}

      {/* Oferta de saída: 1º voltar (mobile), exit intent (desktop), 45s parado
          (só desktop, e desliga quando a VSL começa).
          Manda direto ao SKU com desconto, sem passar pelo upsell: quem está
          saindo já levou uma interrupção — a segunda derruba a venda. */}
      <ExitOfferGate utmSource={campanha} />
    </main>
  );
}
