import { WhatsAppIcon } from "@/components/lovable/Icons";
import { WHATSAPP_URL } from "@/lib/constants";

/**
 * Bolinha do SAC no WhatsApp. `cz-whatsapp-float` define a altura em
 * globals.css: sobe acima da StickyPriceBar quando ela está visível
 * (`html[data-cz-sticky]`), em vez de sumir.
 */
export default function FloatingWhatsApp() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com o SAC CarboZé pelo WhatsApp"
      className="cz-whatsapp-float fixed right-6 z-50 bg-[#25D366] text-white rounded-full p-3.5 shadow-xl shadow-black/30 hover:scale-110 active:scale-95 transition-all duration-300"
    >
      <WhatsAppIcon className="w-6 h-6" />
    </a>
  );
}
