"use client";

import Script from "next/script";
import { useEffect, useRef, useState, type ReactNode } from "react";

/*
 * `payt_action` e `payt_element` são atributos da Payt, não do HTML. O React
 * repassa atributos minúsculos desconhecidos para o DOM sem reclamar, mas o
 * TypeScript não conhece os dois — daí a declaração. Sem ela, a alternativa
 * seria um `as any` no JSX, que apagaria a checagem do resto das props.
 */
declare module "react" {
  interface AnchorHTMLAttributes<T> {
    payt_action?: string;
  }
  interface SelectHTMLAttributes<T> {
    payt_element?: string;
  }
}

/**
 * Botão de compra em 1 clique da Payt.
 *
 * O script da Payt procura no DOM os elementos com `payt_action` e liga o
 * clique neles. Isso impõe duas coisas ao redor deste componente:
 *
 * 1. **O script carrega DEPOIS do botão existir.** Por isso ele é montado
 *    aqui dentro, junto do <a>, e não no layout da página. Carregado no topo,
 *    ele varreria um DOM em que o botão ainda não existe — a etapa de
 *    revisão da oferta só aparece uns 20s depois, no fim do segundo giro.
 *
 * 2. **O botão não pode ser destruído e recriado.** Se a Payt guardou uma
 *    referência ao nó, um <a> novo nasce sem vínculo. É por isso que o popup
 *    da oferta fica montado e apenas se esconde ao fechar, em vez de
 *    desmontar — ver `ResultadoPopup`.
 *
 * `next/script` cuida de carregar uma vez só, mesmo com o componente montando
 * mais de uma vez.
 *
 * O <select> de parcelas vem do snippet da Payt e aparece acima do botão, para
 * a pessoa escolher o parcelamento da nova compra (quem parcelou a primeira
 * não pode ser cobrado de uma vez sem escolher). As opções são preenchidas
 * pelo script da Payt; enquanto não houver nenhuma, o campo fica escondido.
 * Para a Payt oferecer parcelas, é no editor do upsell que se marca
 * "permitir parcelas".
 */

type Props = {
  /**
   * Objeto de 1 clique do produto QUE ESTÁ NA TELA. Vem de ofertaPosCompra(),
   * que tira o produto exibido e o objeto da mesma chave — nunca passar um
   * objeto fixo aqui.
   */
  objeto: string;
  /** Script da página de upsell da Payt dona desse objeto. */
  script: string;
  className?: string;
  children: ReactNode;
  /** Dispara junto do clique: pixel, marca de funil, o que for. */
  onClick?: () => void;
};

const CAMPO_PARCELAS =
  "mt-1 w-full rounded-xl border border-white/20 bg-[#0a0d08] px-4 py-3 " +
  "font-[family-name:var(--font-archivo)] text-[15px] text-white focus:border-limao focus:outline-none";

export default function BotaoPayt({ objeto, script, className, children, onClick }: Props) {
  const parcelasRef = useRef<HTMLSelectElement | null>(null);
  const [temParcelas, setTemParcelas] = useState(false);

  // As opções de parcela chegam pelo script da Payt, depois da montagem.
  useEffect(() => {
    const el = parcelasRef.current;
    if (!el) return;
    const ver = () => setTemParcelas(el.options.length > 0);
    ver();
    const obs = new MutationObserver(ver);
    obs.observe(el, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <label className={temParcelas ? "block text-left" : "hidden"}>
        <span className="font-[family-name:var(--font-archivo)] text-[13px] text-white/70">Parcelas</span>
        <select ref={parcelasRef} payt_element="installment" data-object={objeto} className={CAMPO_PARCELAS} />
      </label>

      {/*
        `href="#"` é o que o snippet da Payt manda usar — quem cancela o
        pulo é o script deles. Se ele não tiver carregado, o clique não
        compra: é o motivo de o script vir junto e não depois.
      */}
      <a
        href="#"
        payt_action="oneclick_buy"
        data-object={objeto}
        onClick={onClick}
        className={className}
      >
        {children}
      </a>


      <Script src={script} strategy="afterInteractive" />
    </>
  );
}
