// Qual kit a oferta pós-compra mostra e COMO ele é comprado.
//
// É o único lugar que decide isso, e o produto da tela e o objeto cobrado saem
// da MESMA chave: não existe caminho em que o card mostra um kit e o botão
// dispara o objeto de 1 clique de outro (o descompasso que deixava a tela
// anunciar "Kit 10 Sachês R$ 47,90" enquanto o botão cobrava o Kit 5 Frascos).
//
// Sem imports de propósito: roda igual no navegador e no teste
// (tests/oferta-pos-compra.test.mjs).

export type ChaveKit = "carro" | "moto";
export type ProdutoComprado = "sache" | "pack" | null;

export type OfertaPosCompra<K> = {
  chave: ChaveKit;
  kit: K;
  /** "1clique": cobra no cartão da compra anterior. "checkout": página normal da Payt. */
  modo: "1clique" | "checkout";
  /** Objeto de 1 clique do MESMO kit exibido; null no modo checkout. */
  objeto: string | null;
};

/**
 * Quem comprou sachê vê o kit de sachês; quem comprou o pack ou não foi
 * identificado vê o kit de frascos. O objeto é sempre o do kit exibido; sem
 * objeto configurado para ele, vai pelo checkout normal.
 */
export function ofertaPosCompra<K>(
  produto: ProdutoComprado,
  kits: Record<ChaveKit, K>,
  objetos: Record<ChaveKit, string | null>,
): OfertaPosCompra<K> {
  const chave: ChaveKit = produto === "sache" ? "moto" : "carro";
  const objeto = objetos[chave] || null;
  return { chave, kit: kits[chave], modo: objeto ? "1clique" : "checkout", objeto };
}
