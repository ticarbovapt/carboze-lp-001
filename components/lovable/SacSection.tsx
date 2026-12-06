import WhatsAppButton from "@/components/lovable/WhatsAppButton";
import { CheckCircleIcon } from "@/components/lovable/Icons";
import { SAC_WHATSAPP_EXIBICAO, WHATSAPP_URL } from "@/lib/constants";

interface SacSectionProps {
  /**
   * `lp`: fecha o FAQ das landing pages — card escuro sobre fundo branco, com
   * os destaques da entrega e o atalho para a política de frete.
   * `politica`: dentro da própria política (fundo escuro), sem o atalho.
   */
  variante?: "lp" | "politica";
}

const DESTAQUES = ["Frete grátis para todo o Brasil", "Postagem em até 5 dias úteis", "Acompanhamento pelo WhatsApp"];

/** Bloco "Fale com o SAC": WhatsApp do SAC + caminho para a política de frete. */
export default function SacSection({ variante = "lp" }: SacSectionProps) {
  const lp = variante === "lp";

  return (
    <section className={lp ? "bg-white pb-16 md:pb-24" : ""}>
      <div className={`mx-auto px-6 md:px-10 ${lp ? "max-w-6xl" : "max-w-5xl"}`}>
        <div
          className={`relative overflow-hidden rounded-3xl p-7 md:p-10 ${
            lp
              ? "bg-verde-escuro shadow-[0_24px_60px_-28px_rgba(9,58,48,0.55)]"
              : "border border-white/10 bg-white/[0.05]"
          }`}
        >
          {lp && (
            <div
              className="pointer-events-none absolute -right-24 -top-32 h-[380px] w-[380px] rounded-full bg-limao/[0.10] blur-[110px]"
              aria-hidden="true"
            />
          )}

          <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] text-limao">
                Atendimento
              </p>
              <h2 className="mt-3 font-[family-name:var(--font-basement)] text-[26px] font-extrabold uppercase leading-tight text-white sm:text-3xl md:text-4xl">
                Fale com o SAC
              </h2>
              <p className="mt-3 font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/70">
                Dúvida sobre o produto, o seu pedido ou a entrega? Chama a gente no WhatsApp: o SAC CarboZé
                acompanha você do pedido até a sua porta.
              </p>

              {lp && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {DESTAQUES.map((d) => (
                    <li
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 font-[family-name:var(--font-archivo)] text-xs text-white/80"
                    >
                      <CheckCircleIcon className="h-3.5 w-3.5 text-limao" />
                      {d}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex w-full flex-col gap-3 md:w-auto md:shrink-0 md:items-stretch">
              <WhatsAppButton label="Falar com o SAC" href={WHATSAPP_URL} className="w-full whitespace-nowrap md:w-auto" />
              {lp && (
                <a
                  href="/politica-de-frete"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-white/25 px-5 py-3.5
                             font-[family-name:var(--font-basement)] text-[13px] font-bold uppercase tracking-wide text-white
                             transition-colors hover:border-limao hover:text-limao md:px-8 md:text-base"
                >
                  Ver política de frete
                  <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 8h10M9 4l4 4-4 4" />
                  </svg>
                </a>
              )}
              <p className="text-center font-[family-name:var(--font-archivo)] text-sm text-white/55 md:text-right">
                WhatsApp {SAC_WHATSAPP_EXIBICAO}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
