import type { Metadata } from "next";
import Image from "next/image";
import { SOCIAL_LINKS } from "@/lib/constants";
import { TruckIcon } from "@/components/lovable/Icons";
import FloatingWhatsApp from "@/components/lovable/FloatingWhatsApp";

export const metadata: Metadata = {
  title: "CarboZé — Obrigado pela sua compra",
  description: "Recebemos seu pedido. Já estamos preparando o envio.",
  robots: { index: false, follow: false },
};

const passos = [
  {
    n: "01",
    titulo: "Aviso no WhatsApp",
    body: "Você recebe no WhatsApp a confirmação do pagamento e acompanha o pedido por lá.",
  },
  {
    n: "02",
    titulo: "Separação e envio",
    body: "Etiqueta emitida, em trânsito, entregue: cada movimentação chega no seu WhatsApp.",
  },
  {
    n: "03",
    titulo: "Primeiro uso",
    body: "Despeje no tanque antes de abastecer. Sem medição, sem mecânico.",
  },
];

export default function ObrigadoPage() {
  return (
    <main className="min-h-screen bg-verde-escuro flex flex-col items-center justify-center px-4 pt-12 pb-36 sm:pb-12">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-limao/[0.06] blur-[160px]" />
      </div>

      <div className="relative z-10 w-full max-w-lg flex flex-col items-center text-center">
        <Image
          src="/logo-footer.png"
          alt="CarboZé"
          width={1920}
          height={1080}
          priority
          className="w-auto"
          style={{ height: "80px" }}
        />

        <div className="mt-6 w-16 h-16 rounded-2xl bg-limao flex items-center justify-center text-verde-escuro shadow-lg">
          <TruckIcon className="w-8 h-8" />
        </div>

        <h1 className="mt-5 font-[family-name:var(--font-basement)] font-extrabold uppercase text-white text-2xl sm:text-3xl leading-tight">
          Obrigado! Seu pedido está{" "}
          <span className="text-limao">confirmado.</span>
        </h1>

        <p className="mt-3 font-[family-name:var(--font-archivo)] text-white/70 text-sm md:text-base leading-relaxed max-w-md">
          Já estamos preparando o envio. Os detalhes do pedido e o rastreio
          chegam no seu WhatsApp.
        </p>

        {/* O que acontece agora */}
        <div className="mt-8 w-full flex flex-col gap-3 text-left">
          {passos.map((p) => (
            <div
              key={p.n}
              className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex gap-4"
            >
              <span className="font-[family-name:var(--font-basement)] font-extrabold text-limao text-sm shrink-0">
                {p.n}
              </span>
              <div>
                <p className="font-[family-name:var(--font-basement)] font-bold text-white text-sm">
                  {p.titulo}
                </p>
                <p className="mt-1 font-[family-name:var(--font-archivo)] text-white/70 text-xs leading-relaxed">
                  {p.body}
                </p>
              </div>
            </div>
          ))}
        </div>


        <a
          href={SOCIAL_LINKS.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 font-[family-name:var(--font-archivo)] text-white/70 text-xs hover:text-limao transition-colors"
        >
          Acompanhe @ocarboze
        </a>
        <a
          href="/politica-de-frete"
          className="mt-2 font-[family-name:var(--font-archivo)] text-white/70 text-xs hover:text-limao transition-colors"
        >
          Prazos de entrega: política de frete
        </a>
      </div>

      <FloatingWhatsApp />
    </main>
  );
}
