// Repassa o pedido (`_o`) e o método (`_m`) que a Payt põe na URL do upsell
// para um link de checkout da página.
//
// O script de 1 clique da Payt faz isso sozinho, mas só nos links que já
// existem quando ele inicia — e ele inicia no carregamento, antes de o popup
// da oferta montar. Por isso o site repassa os dois no link "Prefiro comprar
// o outro kit". Sem imports: roda igual no navegador e no teste
// (tests/params-payt.test.mjs).

const PARAMS_PAYT = ["_o", "_m"] as const;

/**
 * `href` com `_o` e `_m` da busca da página (`location.search`). Só acrescenta
 * o que existe e não está vazio, nunca duplica um parâmetro que o link já
 * tem, e mantém o destino e os demais parâmetros. Link relativo ou inválido
 * volta como veio.
 */
export function comParamsPayt(href: string, busca: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  const daPagina = new URLSearchParams(busca);
  let mudou = false;
  for (const nome of PARAMS_PAYT) {
    const valor = daPagina.get(nome);
    if (!valor || url.searchParams.has(nome)) continue;
    url.searchParams.append(nome, valor);
    mudou = true;
  }
  return mudou ? url.toString() : href;
}
