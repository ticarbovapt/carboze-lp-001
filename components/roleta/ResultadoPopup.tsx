"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BLOCO_GUARDADO, ID_BLOCO_PAYT } from "./BlocoPayt";
import { ROLETA, resgateWhatsApp, type KitRoleta, type PremioRoleta } from "@/lib/constants";
import { marcarUpsellResolvido } from "@/lib/funnelState";
import { comParamsPayt } from "@/lib/paramsPayt";
import { track } from "@/lib/metaPixel";
import type { OfertaPosCompra } from "@/lib/ofertaPosCompra";

// Comprar e recusar: o mesmo tamanho e o mesmo destaque.
const BOTAO =
  "flex w-full items-center justify-center rounded-2xl px-5 py-4 text-center " +
  "font-[family-name:var(--font-basement)] font-extrabold uppercase text-base leading-tight " +
  "transition-all active:scale-[0.98]";
const BOTAO_PRIMARIO = `${BOTAO} bg-limao text-verde-escuro hover:brightness-110`;
const BOTAO_SECUNDARIO = `${BOTAO} bg-white text-verde-escuro hover:brightness-95`;

/**
 * O resultado do giro, subindo na frente da roleta.
 *
 * Sobe da base no celular e centraliza no desktop: no celular o canto de baixo
 * é onde o polegar já está, e a animação vindo dali faz o botão chegar embaixo
 * do dedo em vez de longe dele.
 *
 * `max-h: 85svh` com rolagem interna porque o conteúdo varia — o card do kit é
 * bem mais alto que o aviso de chance extra, e em tela baixa o de cima é o que
 * some primeiro. `svh` e não `dvh`: o painel não pode mudar de tamanho enquanto
 * a barra do navegador aparece e some.
 */

type Props = {
  premio: PremioRoleta;
  codigo: string;
  /** Sobrou giro: o desfecho ainda não é o final, é uma chance a mais. */
  chanceExtra: boolean;
  /**
   * Kit da oferta e COMO ele é comprado. Produto exibido e objeto cobrado
   * saem da mesma chave (lib/ofertaPosCompra) — nunca um na tela e outro no
   * cartão.
   */
  oferta: OfertaPosCompra<KitRoleta>;
  /** O outro kit, oferecido pelo checkout normal da Payt. */
  outroKit: KitRoleta;
  /**
   * Fechado, ele se ESCONDE — não desmonta. O botão da Payt é ligado ao nó do
   * <a> pelo script deles; recriar o nó a cada abertura o deixaria sem
   * vínculo, e o cliente clicaria num botão morto. Ver BlocoPayt.
   */
  aberto: boolean;
  onFechar: () => void;
  /** Só existe quando há giro sobrando. */
  onGirarDeNovo?: () => void;
};

export default function ResultadoPopup({
  premio,
  codigo,
  chanceExtra,
  oferta,
  outroKit,
  aberto,
  onFechar,
  onGirarDeNovo,
}: Props) {
  const painelRef = useRef<HTMLDivElement | null>(null);
  /** Oferta → revisão: nada é cobrado antes de "Confirmar compra". */
  const [revisando, setRevisando] = useState(false);
  const { kit, objeto } = oferta;
  const umClique = oferta.modo === "1clique" && objeto !== null;
  const primeiroRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  /*
   * "Prefiro o outro kit" leva o pedido (_o) e o método (_m) da Payt. Calculado
   * já na primeira renderização — o popup só existe no navegador — para o
   * href não mudar depois de montado (a UTMify também reescreve links).
   */
  const [hrefOutroKit] = useState(() =>
    typeof window === "undefined" ? outroKit.href : comParamsPayt(outroKit.href, window.location.search),
  );
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;

  /*
   * O botão da Payt vem pronto do servidor (BlocoPayt), já ligado pelo script
   * deles. Aqui o MESMO nó é movido para a vaga da revisão — mover não recria
   * nem desfaz o vínculo — e volta para casa se a vaga sumir. Nada de
   * preventDefault: o clique segue inteiro para a Payt.
   */
  const vagaPayt = useCallback((vaga: HTMLDivElement | null) => {
    const bloco = vaga && document.getElementById(ID_BLOCO_PAYT);
    if (!vaga || !bloco) return;
    const casa = bloco.parentElement;
    const depois = bloco.nextSibling;
    vaga.appendChild(bloco);
    bloco.classList.remove(BLOCO_GUARDADO);

    const botao = bloco.querySelector("a[payt_action]");
    const aoConfirmar = () => {
      marcarUpsellResolvido();
      // A tela agora é da Payt: o fundo escuro do popup (z-50) cobriria o
      // checkout deles. O atraso deixa o handler da Payt rodar inteiro.
      setTimeout(() => onFecharRef.current(), 250);
    };
    botao?.addEventListener("click", aoConfirmar);

    // O select de parcelas só aparece quando a Payt preenche as opções.
    const parcelas = bloco.querySelector("select");
    const verParcelas = () => {
      if (parcelas) parcelas.style.display = parcelas.options.length > 0 ? "" : "none";
    };
    verParcelas();
    const obs = parcelas ? new MutationObserver(verParcelas) : null;
    if (parcelas) obs?.observe(parcelas, { childList: true, subtree: true });

    return () => {
      obs?.disconnect();
      botao?.removeEventListener("click", aoConfirmar);
      bloco.inert = true;
      bloco.setAttribute("aria-hidden", "true");
      bloco.classList.add(BLOCO_GUARDADO);
      casa?.insertBefore(bloco, depois);
    };
  }, []);

  // Acionável SÓ com a revisão aberta e à vista. Fora dela, `inert`: sem
  // toque, clique, teclado ou leitor de tela — nada de compra acidental.
  const revisaoAtiva = aberto && revisando && umClique;
  useLayoutEffect(() => {
    const bloco = document.getElementById(ID_BLOCO_PAYT);
    if (!bloco) return;
    bloco.inert = !revisaoAtiva;
    if (revisaoAtiva) bloco.removeAttribute("aria-hidden");
    else bloco.setAttribute("aria-hidden", "true");
  }, [revisaoAtiva]);

  // Foco no botão principal e Esc para fechar. Sem isso o popup é uma imagem:
  // quem navega por teclado ficaria preso atrás dele.
  useEffect(() => {
    if (!aberto) return;
    primeiroRef.current?.focus();
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") onFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto, onFechar]);

  // Trava a rolagem do fundo enquanto o popup está aberto — senão o toque
  // "atravessa" o overlay e a página corre por baixo dele no celular.
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [aberto]);

  const cor = premio.tom === "nada" ? "text-red-400" : "text-limao";

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center ${
        aberto ? "" : "invisible pointer-events-none"
      }`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!aberto}
      aria-labelledby="roleta-resultado-titulo"
    >
      {/* Fundo. Clicar fora fecha — é o gesto que todo mundo tenta primeiro. */}
      <button
        type="button"
        aria-label="Fechar"
        onClick={onFechar}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm cursor-default"
      />

      <div
        ref={painelRef}
        className="popup-sobe relative w-full max-w-md max-h-[85svh] overflow-y-auto
                   rounded-t-3xl sm:rounded-3xl sm:mx-4
                   border border-limao/25 bg-[#0a0d08] p-6 pb-8 text-center
                   shadow-[0_-8px_60px_rgba(169,218,0,0.18)] sm:shadow-[0_0_60px_rgba(169,218,0,0.18)]"
        style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom))" }}
      >
        {/* Alça: no celular ela diz "isto se puxa/fecha" sem precisar escrever */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 sm:hidden" />

        <p
          className={`font-[family-name:var(--font-basement)] font-bold uppercase text-[11px] tracking-[0.18em] ${cor}`}
        >
          {chanceExtra ? "Quase!" : premio.resgate === "checkout" ? "Sua oferta de cliente" : "Resultado do giro"}
        </p>

        <h2
          id="roleta-resultado-titulo"
          className="mt-2 font-[family-name:var(--font-basement)] font-extrabold uppercase text-white text-[26px] leading-[1.05]"
        >
          {chanceExtra ? (
            <>
              Mais <span className="text-limao">1 chance</span> para você
            </>
          ) : (
            premio.titulo
          )}
        </h2>

        <p className="mt-3 font-[family-name:var(--font-archivo)] text-white/60 text-sm leading-relaxed">
          {chanceExtra
            ? "A roda parou no gomo vazio, mas você não vai embora assim. Gire de novo — esta é por nossa conta."
            : premio.descricao}
        </p>

        {chanceExtra ? (
          <button
            type="button"
            ref={primeiroRef as React.RefObject<HTMLButtonElement>}
            onClick={onGirarDeNovo}
            className="cta-shine roleta-cta mt-6 w-full rounded-2xl bg-limao px-6 py-5
                       font-[family-name:var(--font-basement)] font-extrabold uppercase
                       text-verde-escuro text-xl tracking-wide
                       hover:brightness-110 active:scale-[0.98] transition-all"
          >
            Girar de novo
          </button>
        ) : premio.resgate === "whatsapp" ? (
          <>
            <div className="mt-5 rounded-xl border border-limao/25 bg-limao/[0.06] px-4 py-3">
              <p className="font-[family-name:var(--font-archivo)] text-white/45 text-[11px] uppercase tracking-wider">
                Código do seu giro
              </p>
              <p className="mt-1 font-[family-name:var(--font-basement)] font-extrabold text-limao text-2xl tracking-[0.12em] tabular-nums">
                {codigo}
              </p>
            </div>
            <a
              ref={primeiroRef as React.RefObject<HTMLAnchorElement>}
              href={resgateWhatsApp(premio.titulo, codigo)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("Lead", { content_name: `roleta:${premio.id}` })}
              className="cta-shine mt-4 block w-full rounded-2xl bg-limao px-5 py-4
                         font-[family-name:var(--font-basement)] font-extrabold uppercase
                         text-verde-escuro text-base hover:brightness-110 active:scale-[0.98] transition-all"
            >
              {premio.ctaLabel}
            </a>
            <p className="mt-3 font-[family-name:var(--font-archivo)] text-white/35 text-xs">
              Guarde o código: ele é o comprovante do seu giro.
            </p>
          </>
        ) : (
          <>
            {/* ─── Oferta ─── */}
            <div className={revisando ? "hidden" : ""}>
              <div className="mt-5 rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-left">
                <p className="font-[family-name:var(--font-basement)] font-extrabold uppercase text-white text-base leading-tight">
                  {kit.titulo}
                </p>
                <p className="mt-0.5 font-[family-name:var(--font-archivo)] text-white/70 text-sm">
                  {kit.quantidade} · {kit.subtitulo}
                </p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="font-[family-name:var(--font-archivo)] text-white/55 text-sm line-through">{kit.de}</span>
                  <span className="font-[family-name:var(--font-basement)] font-extrabold text-limao text-2xl leading-none">
                    {kit.por}
                  </span>
                </p>
              </div>

              <p className="mt-4 rounded-xl bg-white/[0.06] px-4 py-3 text-left font-[family-name:var(--font-archivo)] text-white text-[15px] leading-snug">
                {umClique
                  ? "Esta é uma nova compra, separada do seu pedido, cobrada no mesmo cartão usado agora. Você escolhe as parcelas antes de confirmar."
                  : "Esta é uma nova compra, separada do seu pedido. Você revisa e paga na próxima tela."}
              </p>

              <div className="mt-4 flex flex-col gap-3">
                <button
                  type="button"
                  ref={primeiroRef as React.RefObject<HTMLButtonElement>}
                  onClick={() => setRevisando(true)}
                  className={BOTAO_PRIMARIO}
                >
                  Comprar {kit.nome} por {kit.por}
                </button>
                <a href={ROLETA.declineHref} onClick={marcarUpsellResolvido} className={BOTAO_SECUNDARIO}>
                  Não quero agora, ir para o meu pedido
                </a>
              </div>

              {/* O desconto vale para os dois kits; o outro vai pelo checkout
                  normal da Payt, onde a pessoa revisa e paga. */}
              <a
                href={hrefOutroKit}
                onClick={marcarUpsellResolvido}
                className="mt-4 block font-[family-name:var(--font-archivo)]
                           text-white/70 text-sm underline underline-offset-4 hover:text-white transition-colors"
              >
                Prefiro comprar o {outroKit.nome} por {outroKit.por}
              </a>
            </div>

            {/* ─── Revisão antes de cobrar ───
                Fica montada (só escondida): o botão da Payt precisa existir
                quando o script deles carrega e não pode ser recriado. */}
            <div className={revisando ? "" : "hidden"}>
              <dl className="mt-5 divide-y divide-white/10 rounded-2xl border border-white/15 bg-white/[0.04] px-4 text-left font-[family-name:var(--font-archivo)] text-[15px]">
                {(
                  [
                    ["Produto", kit.titulo],
                    ["Quantidade", kit.quantidade],
                    ["Valor à vista", kit.por],
                    [
                      "Pagamento",
                      umClique
                        ? "Cartão de crédito, no mesmo cartão da compra que você acabou de fazer. Antes de confirmar, escolha as parcelas no campo logo abaixo do botão: parcelado tem juros, e o valor de cada parcela aparece em cada opção."
                        : "Você escolhe a forma de pagamento e as parcelas na próxima tela (checkout da Payt)",
                    ],
                    ["Pedido", "Nova compra, separada do seu pedido. Aparece separada na fatura."],
                  ] as const
                ).map(([rotulo, valor]) => (
                  <div key={rotulo} className="flex flex-col gap-0.5 py-2.5">
                    <dt className="text-white/60 text-[13px]">{rotulo}</dt>
                    <dd className="text-white">{valor}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 flex flex-col gap-3">
                {umClique ? (
                  // Vaga do botão da Payt, que chega pronto do servidor.
                  <div ref={vagaPayt} />
                ) : (
                  <a href={kit.href} onClick={marcarUpsellResolvido} className={BOTAO_PRIMARIO}>
                    Ir para o pagamento
                  </a>
                )}
                <button type="button" onClick={() => setRevisando(false)} className={BOTAO_SECUNDARIO}>
                  Voltar
                </button>
              </div>
            </div>
          </>
        )}

        {!chanceExtra && premio.resgate === "whatsapp" && (
          <a
            href={ROLETA.declineHref}
            onClick={marcarUpsellResolvido}
            className="mt-6 block font-[family-name:var(--font-archivo)]
                       text-white/30 text-xs underline underline-offset-4 hover:text-white/60 transition-colors"
          >
            {premio.resgate === "whatsapp"
              ? "Resgatar depois, ir para o meu pedido"
              : "Não quero agora, ir para o meu pedido"}
          </a>
        )}
      </div>
    </div>
  );
}
