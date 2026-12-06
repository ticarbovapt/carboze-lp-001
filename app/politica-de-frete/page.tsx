import type { Metadata } from "next";
import Image from "next/image";
import LovableHeader from "@/components/LovableHeader";
import FloatingWhatsApp from "@/components/lovable/FloatingWhatsApp";
import WhatsAppButton from "@/components/lovable/WhatsAppButton";
import { TruckIcon } from "@/components/lovable/Icons";
import { EMPRESA, SAC_WHATSAPP_EXIBICAO, WHATSAPP_URL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Política de Frete e Entrega",
  description:
    "Frete grátis para todo o Brasil, postagem em até 5 dias úteis, rastreio por e-mail e o que fazer em caso de atraso, extravio ou avaria.",
  alternates: { canonical: "/politica-de-frete" },
};

const ATUALIZADA_EM = "6 de dezembro de 2026";

/* ─── Ícones (traço, mesmo peso dos ícones da LP) ─────────────── */
function Icone({ children, className = "h-5 w-5" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
const IconeRelogio = (p: { className?: string }) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icone>
);
const IconeEmail = (p: { className?: string }) => (
  <Icone {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Icone>
);
const IconeEscudo = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" />
    <path d="m9 12 2 2 4-4" />
  </Icone>
);
const IconeCartao = (p: { className?: string }) => (
  <Icone {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 10h18M7 15h3" />
  </Icone>
);
const IconeCaixa = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
    <path d="m3 8 9 5 9-5M12 13v8" />
  </Icone>
);
const IconeCasa = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M3 11 12 4l9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-6h4v6" />
  </Icone>
);
const IconePin = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Icone>
);
const IconeDevolver = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" />
    <path d="M4 4v4.7h4.7" />
  </Icone>
);
const IconeLoja = (p: { className?: string }) => (
  <Icone {...p}>
    <path d="M4 9 5.5 4h13L20 9" />
    <path d="M4 9h16v2a3 3 0 0 1-5.3 1.9A3 3 0 0 1 12 14a3 3 0 0 1-2.7-1.1A3 3 0 0 1 4 11z" />
    <path d="M5.5 14v6h13v-6" />
  </Icone>
);
const IconeInfo = (p: { className?: string }) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Icone>
);

/* ─── Conteúdo ─────────────────────────────────────────────────── */
const DESTAQUES = [
  { icone: <TruckIcon className="h-5 w-5" />, titulo: "Frete grátis", texto: "Para qualquer endereço do Brasil" },
  { icone: <IconeRelogio />, titulo: "Até 5 dias úteis", texto: "Para postar, após o pagamento aprovado" },
  { icone: <IconeEmail />, titulo: "Rastreio por e‑mail", texto: "Código enviado assim que despachar" },
  { icone: <IconeEscudo />, titulo: "Extravio ou avaria", texto: "Você escolhe: novo envio ou reembolso" },
];

const ETAPAS = [
  {
    n: "01",
    icone: <IconeCartao />,
    titulo: "Pagamento aprovado",
    texto: "O prazo começa a contar quando o pagamento é aprovado.",
    detalhes: [
      ["Pix", "em poucos minutos"],
      ["Cartão", "após a operadora aprovar"],
      ["Boleto", "até 3 dias úteis*"],
    ],
  },
  {
    n: "02",
    icone: <IconeCaixa />,
    titulo: "Postagem",
    texto:
      "Separamos seu pedido e entregamos à transportadora em até 5 dias úteis (segunda a sexta, exceto feriados nacionais).",
  },
  {
    n: "03",
    icone: <TruckIcon className="h-5 w-5" />,
    titulo: "Em transporte",
    texto:
      "O envio é feito por transportadoras parceiras, via Melhor Envio. O tempo de viagem depende do CEP de destino.",
  },
  {
    n: "04",
    icone: <IconeCasa />,
    titulo: "Na sua porta",
    texto:
      "Acompanhe pelo link e pelo código de rastreio que chegam no seu e-mail. Não achou? Confira o spam e a aba de promoções.",
  },
];

/* ─── Peças ────────────────────────────────────────────────────── */
function Eyebrow({ children, claro }: { children: React.ReactNode; claro?: boolean }) {
  return (
    <p
      className={`font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] ${
        claro ? "text-limao" : "text-verde-escuro/70"
      }`}
    >
      {children}
    </p>
  );
}

function Card({
  icone,
  titulo,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-verde-escuro/[0.08] bg-white p-6 shadow-[0_2px_10px_-4px_rgba(9,58,48,0.14)] md:p-7">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-verde-escuro/[0.06] text-verde-escuro">
          {icone}
        </span>
        <h3 className="font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase leading-tight text-verde-escuro">
          {titulo}
        </h3>
      </div>
      <div className="mt-4 space-y-3 font-[family-name:var(--font-archivo)] text-sm leading-relaxed text-zinc-700">
        {children}
      </div>
    </div>
  );
}

function LinkSac({ escuro }: { escuro?: boolean }) {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`font-semibold underline decoration-1 underline-offset-2 ${
        escuro ? "text-verde-escuro hover:text-verde-texto" : "text-limao"
      }`}
    >
      WhatsApp do SAC
    </a>
  );
}

/* ─── Página ───────────────────────────────────────────────────── */
export default function PoliticaDeFretePage() {
  return (
    <main className="flex min-h-dvh flex-col bg-verde-escuro">
      <LovableHeader hideNav />

      {/* Topo */}
      <section className="relative overflow-hidden pb-14 pt-24 md:pb-20 md:pt-28">
        <div
          className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-limao/[0.09] blur-[140px]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-5xl px-6 md:px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-limao/30 bg-limao/10 px-3.5 py-1.5 font-[family-name:var(--font-archivo)] text-[11px] font-semibold uppercase tracking-[0.18em] text-limao">
            <TruckIcon className="h-4 w-4" />
            Entrega CarboZé
          </span>
          <h1 className="mt-5 font-[family-name:var(--font-basement)] text-4xl font-extrabold uppercase leading-[0.95] text-white sm:text-5xl md:text-6xl">
            Política de frete <br className="hidden sm:block" />
            <span className="text-limao">e entrega</span>
          </h1>
          <p className="mt-5 max-w-xl font-[family-name:var(--font-archivo)] text-base leading-relaxed text-white/75 md:text-lg">
            Como o seu pedido chega até você: prazos, rastreio e o que fazer se algo sair do previsto.
          </p>
          <p className="mt-3 font-[family-name:var(--font-archivo)] text-xs text-white/45">
            Atualizada em {ATUALIZADA_EM}
          </p>

          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {DESTAQUES.map((d) => (
              <div key={d.titulo} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 md:p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-limao text-verde-escuro">
                  {d.icone}
                </span>
                <p className="mt-4 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase leading-tight text-white md:text-base">
                  {d.titulo}
                </p>
                <p className="mt-1.5 font-[family-name:var(--font-archivo)] text-xs leading-snug text-white/60 md:text-sm">
                  {d.texto}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Conteúdo (claro, como as seções de produto da LP) */}
      <section className="bg-gradient-to-b from-[#E4EBE8] via-[#ECF1EF] to-[#E7EEEB] py-16 md:py-24">
        <div className="mx-auto max-w-5xl px-6 md:px-10">
          {/* Linha do tempo */}
          <Eyebrow>Passo a passo</Eyebrow>
          <h2 className="mt-3 font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase leading-tight text-verde-escuro sm:text-4xl">
            Do pedido <span className="text-verde-texto">à sua porta.</span>
          </h2>

          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {ETAPAS.map((e) => (
              <li
                key={e.n}
                className="flex flex-col rounded-2xl border border-verde-escuro/[0.08] bg-white p-6 shadow-[0_2px_10px_-4px_rgba(9,58,48,0.14)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-verde-escuro font-[family-name:var(--font-basement)] text-sm font-extrabold text-limao">
                    {e.n}
                  </span>
                  <span className="text-verde-escuro/35">{e.icone}</span>
                </div>
                <h3 className="mt-5 font-[family-name:var(--font-basement)] text-base font-extrabold uppercase leading-tight text-verde-escuro">
                  {e.titulo}
                </h3>
                <p className="mt-2 font-[family-name:var(--font-archivo)] text-sm leading-relaxed text-zinc-700">
                  {e.texto}
                </p>
                {e.detalhes && (
                  <dl className="mt-4 space-y-1.5 border-t border-verde-escuro/[0.08] pt-4">
                    {e.detalhes.map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-3 font-[family-name:var(--font-archivo)] text-[13px]">
                        <dt className="font-bold text-verde-escuro">{k}</dt>
                        <dd className="text-right text-zinc-600">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ol>

          <div className="mt-4 flex gap-3 rounded-xl border border-verde-escuro/[0.08] bg-verde-escuro/[0.04] px-4 py-3.5 font-[family-name:var(--font-archivo)] text-[13px] leading-relaxed text-zinc-700">
            <IconeInfo className="mt-0.5 h-4 w-4 shrink-0 text-verde-escuro" />
            <p>
              <b className="text-verde-escuro">Prazo total = postagem + transporte.</b> A previsão exata de entrega
              aparece no rastreio do pedido. *Boleto, quando disponível como forma de pagamento.
            </p>
          </div>

          {/* Situações especiais */}
          <div className="mt-16 md:mt-24">
            <Eyebrow>Situações especiais</Eyebrow>
            <h2 className="mt-3 font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase leading-tight text-verde-escuro sm:text-4xl">
              Se algo sair <span className="text-verde-texto">do previsto.</span>
            </h2>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              <Card icone={<IconeEscudo />} titulo="Atraso, extravio ou avaria">
                <p>
                  Passou da previsão ou o rastreio parou? Fale com o SAC: acionamos a transportadora e acompanhamos
                  até resolver.
                </p>
                <p>Se o pedido for extraviado ou chegar danificado ou com a embalagem violada, você escolhe:</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-verde-escuro px-3.5 py-3 text-center">
                    <p className="font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase text-limao">
                      Novo envio
                    </p>
                    <p className="mt-0.5 text-xs text-white/70">sem custo</p>
                  </div>
                  <div className="rounded-xl bg-verde-escuro px-3.5 py-3 text-center">
                    <p className="font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase text-limao">
                      Reembolso
                    </p>
                    <p className="mt-0.5 text-xs text-white/70">integral do valor pago</p>
                  </div>
                </div>
                <p>
                  Produto danificado? Mande fotos da embalagem e do produto pelo <LinkSac escuro /> para agilizar.
                </p>
              </Card>

              <Card icone={<IconePin />} titulo="Endereço e recebimento">
                <p>
                  Confira se o endereço está completo ao finalizar a compra: rua, número, complemento, bairro e CEP.
                  Precisa corrigir? Fale com o SAC o quanto antes, porque depois da postagem a alteração pode não ser
                  possível.
                </p>
                <p>
                  A transportadora faz tentativas de entrega. Se o pedido voltar por endereço incorreto, incompleto ou
                  ausência de quem receba, entramos em contato pelo e-mail ou WhatsApp do pedido para combinar um novo
                  envio.
                </p>
              </Card>

              <Card icone={<IconeDevolver />} titulo="Direito de arrependimento">
                <div className="flex items-baseline gap-2">
                  <span className="font-[family-name:var(--font-basement)] text-4xl font-extrabold leading-none text-verde-escuro">
                    7 dias
                  </span>
                  <span className="text-xs text-zinc-500">corridos, a partir do recebimento</span>
                </div>
                <p>
                  Em compras pela internet você pode desistir do pedido nesse prazo, conforme o art. 49 do Código de
                  Defesa do Consumidor. A devolução não tem custo para você e o valor pago é reembolsado
                  integralmente. Para solicitar, fale com o SAC.
                </p>
              </Card>

              <Card icone={<IconeLoja />} titulo="Compras no Mercado Livre">
                <p>
                  Os produtos CarboZé também são vendidos no Mercado Livre. Pedidos feitos lá são enviados e
                  acompanhados pelo próprio Mercado Livre e seguem as regras de entrega e devolução da plataforma.
                </p>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Atendimento + quem vende */}
      <section className="relative overflow-hidden py-16 pb-36 md:py-24">
        <div
          className="pointer-events-none absolute -bottom-40 right-0 h-[420px] w-[420px] rounded-full bg-limao/[0.07] blur-[130px]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-5xl px-6 md:px-10">
          <div className="flex flex-col gap-7 rounded-3xl border border-white/10 bg-white/[0.05] p-7 md:flex-row md:items-center md:justify-between md:p-10">
            <div className="max-w-md">
              <Eyebrow claro>Atendimento</Eyebrow>
              <h2 className="mt-3 font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase leading-tight text-white">
                Ficou com alguma dúvida?
              </h2>
              <p className="mt-3 font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/70">
                Fale com o SAC CarboZé pelo WhatsApp. A gente acompanha o seu pedido com você.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 md:items-end">
              <WhatsAppButton label="Falar com o SAC" href={WHATSAPP_URL} />
              <p className="font-[family-name:var(--font-archivo)] text-sm text-white/60 md:pr-2">
                {SAC_WHATSAPP_EXIBICAO}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 rounded-2xl border border-white/10 p-6 sm:grid-cols-[1fr_auto_1.6fr] md:p-7">
            {[
              ["Quem vende", EMPRESA.razaoSocial],
              ["CNPJ", EMPRESA.cnpj],
              ["Endereço", EMPRESA.endereco],
            ].map(([rotulo, valor]) => (
              <div key={rotulo}>
                <p className="font-[family-name:var(--font-archivo)] text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  {rotulo}
                </p>
                <p className="mt-1.5 font-[family-name:var(--font-archivo)] text-sm leading-relaxed text-white/85">
                  {valor}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-start gap-2 px-6 sm:flex-row sm:items-center sm:justify-between md:px-10">
          <Image src="/logo-header.png" alt="CarboZé" width={1147} height={198} className="h-6 w-auto opacity-70" />
          <p className="font-[family-name:var(--font-archivo)] text-xs text-white/50">
            © {new Date().getFullYear()} CarboZé · {EMPRESA.razaoSocial} · CNPJ {EMPRESA.cnpj}
          </p>
        </div>
      </footer>

      <FloatingWhatsApp />
    </main>
  );
}
