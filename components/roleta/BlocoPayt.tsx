/**
 * Botão de 1 clique da Payt, renderizado NO SERVIDOR.
 *
 * Vai no HTML inicial, na ordem do snippet da Payt (botão, select, script),
 * para o script deles — e o "Validar minha página" — acharem tudo já na
 * primeira leitura da página, sem depender do nosso JavaScript.
 *
 * Por que `dangerouslySetInnerHTML`: o script da Payt mexe nesses nós (liga o
 * clique, preenche as parcelas) antes mesmo de o React hidratar. Conteúdo
 * injetado assim o React nunca compara nem recria, então o vínculo que a Payt
 * criou no <a> não se perde. O <script> roda uma vez, na leitura do HTML.
 *
 * Fora da tela de revisão o bloco fica `inert` (sem toque, clique, teclado ou
 * leitor de tela) e recolhido em 1px. Quem o mostra é o ResultadoPopup, que
 * MOVE o mesmo nó para a revisão — mover não recria nem tira o vínculo — e
 * tira o `inert` só enquanto a revisão está aberta. Ver `usarBlocoPayt`.
 */
export const ID_BLOCO_PAYT = "payt-bloco";

/** Recolhido e inacionável: o estado do bloco fora da tela de revisão. */
export const BLOCO_GUARDADO = "payt-guardado";

type Props = {
  objeto: string;
  script: string;
  nome: string;
  preco: string;
};

const BOTAO =
  "flex w-full items-center justify-center rounded-2xl px-5 py-4 text-center " +
  "font-[family-name:var(--font-basement)] font-extrabold uppercase text-base leading-tight " +
  "transition-all active:scale-[0.98] bg-limao text-verde-escuro hover:brightness-110";

const PARCELAS =
  "mt-3 block w-full rounded-xl border border-white/20 bg-[#0a0d08] px-4 py-3 " +
  "font-[family-name:var(--font-archivo)] text-[15px] text-white focus:border-limao focus:outline-none";

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export default function BlocoPayt({ objeto, script, nome, preco }: Props) {
  const obj = escapar(objeto);
  const html =
    `<div id="${ID_BLOCO_PAYT}" class="${BLOCO_GUARDADO}" inert aria-hidden="true">` +
    `<p class="mb-3 font-[family-name:var(--font-archivo)] text-[13px] text-white/70">` +
    `${escapar(nome)} · total à vista <strong class="text-white">${escapar(preco)}</strong></p>` +
    `<a href="#" payt_action="oneclick_buy" data-object="${obj}" class="${BOTAO}">Confirmar compra</a>` +
    `<select payt_element="installment" data-object="${obj}" aria-label="Parcelas" class="${PARCELAS}"></select>` +
    `</div>` +
    `<script type="text/javascript" src="${escapar(script)}"></script>`;

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
