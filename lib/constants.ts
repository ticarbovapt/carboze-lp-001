// ─── URLs base do checkout (Payt) ─────────────────────────────────────────────
// Cada produto tem um link de checkout próprio na Payt.
const NS_MOTOS  = "https://checkout.payt.com.br/f9bbfe6aa571aedc3df0948e1d7fe240"; // Kit 10 sachês 10ml — R$ 59,90
const NS_CARROS = "https://checkout.payt.com.br/77c69cb83752706defb1594a36777a0a"; // Kit 5 frascos 100ml — R$ 149,50

// ─── SACHÊ PELO MERCADO LIVRE (TEMPORÁRIO) ───────────────────────────────────
// O estoque de sachê do nosso CD acabou; no Mercado Livre (Full, estoque
// gerido pelo próprio ML) tem produto. Com a chave ligada, TODO botão de
// compra do sachê no site vai para o anúncio do ML: LPs (/checkoutsache*),
// popup de saída, upsell pós-compra (/upsell) e roleta (/up). Textos e preços
// do site não mudam.
//
// PARA VOLTAR AO NORMAL (CD abastecido): troque para `false` e publique.
// Os links da Payt continuam todos aqui; nada mais precisa ser mexido.
export const SACHE_NO_MERCADO_LIVRE = false;
const SACHE_MERCADO_LIVRE_URL = "https://meli.la/2FCTdJS";

/** Link de compra do sachê: o da Payt, ou o do ML enquanto a chave estiver ligada. */
function sache(linkPayt: string) {
  return SACHE_NO_MERCADO_LIVRE ? SACHE_MERCADO_LIVRE_URL : linkPayt;
}

// ─── VSL hospedada no VTurb ──────────────────────────────────────────────────
// Mesma VSL na seção "A ciência" de todas as LPs. Trocar o vídeo é editar
// estes dois IDs aqui — não em cada página.
export const VSL_VTURB = {
  playerId: "6a7b81237f05f7fc40d60445",
  /** ID do vídeo no CDN. Só para inspeção do manifesto HLS em diagnóstico. */
  videoId: "6a7b80dedc6ab33a6aa04626",
} as const;

// ─── Rota do funil ───────────────────────────────────────────────────────────
// Vai em utm_source para o pedido nascer identificado no admin da loja.
// A campanha (jean, carpower...) vai em utm_campaign, senão as duas
// informações disputariam o mesmo campo e uma se perderia.
export const ROTA = {
  /** LP → checkout. Compra direta, sem oferta no meio. */
  direta: "rotaA",
  /** Oferta pós-compra (/upsell). Gera um 2º pedido que soma ao ticket. */
  upsell: "rotaB",
  /** Popup de saída (Back). Desconto para quem ia embora. */
  back: "rotaC",
} as const;

/** Monta a URL da loja com rota e, quando houver, campanha. */
function comUtm(base: string, rota: string, campanha?: string) {
  const q = new URLSearchParams({ utm_source: rota });
  if (campanha) q.set("utm_campaign", campanha);
  return `${base}?${q.toString()}`;
}

// ─── Checkout padrão ─────────────────────────────────────────────────────────
export const CHECKOUT_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta));
export const CHECKOUT_CARROS = comUtm(NS_CARROS, ROTA.direta);
export const CHECKOUT_URL    = CHECKOUT_MOTOS;

// ─── Checkout da oferta de saída ("Back") ────────────────────────────────────
// SKUs espelho cadastrados na loja já com 5% aplicado no preço:
//   sachê  R$ 59,90 → R$ 56,90      frascos  R$ 149,50 → R$ 142,00
// Preço conferido em nuvemshop:price. Como o desconto vem do produto, o
// usuário não digita cupom nenhum — é o que tira a fricção do popup.
const NS_BACK_MOTOS  = "https://checkout.payt.com.br/0f4fb0228e55d442189db1860a27d1e0"; // Kit 10 sachês — 5% OFF — R$ 56,90
const NS_BACK_CARROS = "https://checkout.payt.com.br/99de2ae7099fdcc9c35fa89a9308cd28"; // Kit 5 frascos — 5% OFF — R$ 142,00

/**
 * Link do desconto de saída. `utm_source=rotaC` marca o pedido como vindo do
 * Back; a campanha da LP vai em utm_campaign para não perder a origem.
 */
export function backCheckout(produto: "motos" | "carros", campanha?: string) {
  const base = produto === "motos" ? NS_BACK_MOTOS : NS_BACK_CARROS;
  const link = comUtm(base, ROTA.back, campanha);
  return produto === "motos" ? sache(link) : link;
}

// ─── Upsell PÓS-COMPRA (/upsell) ─────────────────────────────────────────────
// SKUs "UpSell" cadastrados na loja com 20% abatido no preço:
//   sachê  R$ 59,90 → R$ 47,90      frascos  R$ 149,50 → R$ 119,60
//
// Esta oferta roda DEPOIS do pagamento confirmado. É o que a torna segura:
// como o 1º pedido já fechou, a compra aqui vira um segundo pedido e SOMA ao
// ticket. Os mesmos preços antes do checkout seriam desconto, não upsell —
// o carrinho estaria vazio e o cliente pagaria o menor valor no lugar do cheio.
const NS_UPSELL_MOTOS =
  "https://checkout.payt.com.br/2c6863132637ca56cee2ee5d4c7b0923"; // Kit 10 sachês — 20% OFF — R$ 47,90
const NS_UPSELL_CARROS =
  "https://checkout.payt.com.br/16568b8e0a940230b03b59de97531746"; // Kit 5 frascos — 20% OFF — R$ 119,60

export const UPSELL = {
  /** Minutos do contador de urgência. */
  urgencyMinutes: 15,
  /** Para onde vai quem recusa a oferta. */
  declineHref: "/obrigado",
  /**
   * `por` PRECISA bater com o preço do SKU "UpSell" correspondente na
   * Nuvemshop — é o número que o cliente vê aqui e espera no checkout.
   */
  produtos: {
    moto: {
      titulo: "Kit 10 sachês 10ml",
      nome: "Kit 10 Sachês",
      quantidade: "1 kit com 10 sachês de 10 ml",
      subtitulo: "Ideal para moto · trata 100 litros",
      de: "R$ 59,90",
      por: "R$ 47,90",
      href: sache(comUtm(NS_UPSELL_MOTOS, ROTA.upsell)),
    },
    carro: {
      titulo: "Kit 5 frascos 100ml",
      nome: "Kit 5 Frascos",
      quantidade: "1 kit com 5 frascos de 100 ml",
      subtitulo: "Ideal para carro · trata 500 litros",
      de: "R$ 149,50",
      por: "R$ 119,60",
      href: comUtm(NS_UPSELL_CARROS, ROTA.upsell),
    },
  },
} as const;

// ─── Kit 6 meses (oferta pós-NPS) ─────────────────────────────────────────────
// PROVISÓRIO: aponta p/ o kit de carros até existir o produto "6 meses".
// Trocar a URL abaixo quando o produto real for criado na loja.
export const CHECKOUT_KIT6M = comUtm(NS_CARROS, ROTA.direta, "nps");

// ─── Influencer (genérico) ───────────────────────────────────────────────────
export const CHECKOUT_INFLUENCER_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "influencer"));
export const CHECKOUT_INFLUENCER_CARROS = comUtm(NS_CARROS, ROTA.direta, "influencer");

// ─── Jean ────────────────────────────────────────────────────────────────────
export const CHECKOUT_JEAN_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "jean"));
export const CHECKOUT_JEAN_CARROS = comUtm(NS_CARROS, ROTA.direta, "jean");

// ─── CarPower (LP espelhada da /jean, com UTM próprio) ───────────────────────
export const CHECKOUT_CARPOWER_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "carpower"));
export const CHECKOUT_CARPOWER_CARROS = comUtm(NS_CARROS, ROTA.direta, "carpower");

// ─── Dionísio ────────────────────────────────────────────────────────────────
export const CHECKOUT_DIONISIO_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "dionisio"));
export const CHECKOUT_DIONISIO_CARROS = comUtm(NS_CARROS, ROTA.direta, "dionisio");

// ─── TarjaPreta ──────────────────────────────────────────────────────────────
export const CHECKOUT_TARJAPRETA_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "tarjapreta"));
export const CHECKOUT_TARJAPRETA_CARROS = comUtm(NS_CARROS, ROTA.direta, "tarjapreta");

// ─── Nenel ───────────────────────────────────────────────────────────────────
export const CHECKOUT_NENEL_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, "nenel"));
export const CHECKOUT_NENEL_CARROS = comUtm(NS_CARROS, ROTA.direta, "nenel");

// ─── Comercial na TV Ponta Negra ─────────────────────────────────────────────
// QR do comercial → /q/tv (conta a leitura) → /tv (a LP da home) → checkout
// com utm_campaign=tv-ponta-negra, para a venda nascer identificada na Payt.
export const CAMPANHA_TV = "tv-ponta-negra";
export const CHECKOUT_TV_MOTOS  = sache(comUtm(NS_MOTOS, ROTA.direta, CAMPANHA_TV));
export const CHECKOUT_TV_CARROS = comUtm(NS_CARROS, ROTA.direta, CAMPANHA_TV);

// ─── QR codes rastreáveis (/q/<codigo>) ──────────────────────────────────────
// Cada QR impresso ou exibido aponta para carboze.com.br/q/<codigo>. A rota
// registra a leitura (painel em /qr/admin) e manda para o destino com as UTMs
// da campanha. Novo QR = nova linha aqui; o link impresso nunca muda.
export const QR_CODIGOS: Record<string, { destino: string; nome: string; utm: Record<string, string> }> = {
  tv: {
    nome: "Comercial TV Ponta Negra",
    destino: "/tv",
    utm: { utm_source: "tv", utm_medium: "qrcode", utm_campaign: CAMPANHA_TV },
  },
};

// ─── Contato e social ─────────────────────────────────────────────────────────
// SAC CarboZé. Todo botão de WhatsApp do site (bolinha, cabeçalho, FAQ,
// resgate de prêmio da roleta) abre conversa com este número.
export const WHATSAPP_NUMBER = "558481758713";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const SAC_WHATSAPP_EXIBICAO = "(84) 8175-8713";

// ─── Dados da empresa (política de frete e rodapé) ───────────────────────────
// Loja online precisa mostrar razão social, CNPJ e endereço (Decreto 7.962/2013).
export const EMPRESA = {
  razaoSocial: "Carbo Soluções LTDA (EPP)",
  cnpj: "36.060.692/0001-00",
  endereco: "Rua Coronel José Guimarães, 299 — Lagoa Nova, Natal/RN, CEP 59054-795",
} as const;

export const SOCIAL_LINKS = {
  instagram: "https://instagram.com/ocarboze",
  youtube: "https://youtube.com/@carboze",
  website: "https://carboze.com.br",
};

export const STORES = {
  mercadolivre: "#",
  amazon: "#",
};

// ─── Oferta de saída (/cupom + popup de exit intent) ─────────────────────────
// O desconto vem dos SKUs "Back" acima (preço já abatido), não de cupom.
// Ao mudar `percent` aqui, ajuste também o preço desses SKUs na Nuvemshop —
// senão o popup anuncia um percentual diferente do que o checkout cobra.
export const EXIT_OFFER = {
  /**
   * Liga/desliga o popup de saída em TODAS as LPs de uma vez (home, /jean,
   * /carpower, /dionisio). Desligado também ignora o `?cupom=1`.
   * A rota /cupom segue a mesma flag: desligada, redireciona para a home.
   */
  enabled: true,
  percent: 5,
  /** Minutos do contador de urgência exibido no popup. */
  urgencyMinutes: 10,
  /**
   * Preços exibidos no popup. `por` PRECISA bater com o preço do SKU "Back"
   * correspondente na Nuvemshop — é o número que o cliente vê aqui e espera
   * encontrar no checkout. Conferir em nuvemshop:price ao mexer.
   */
  produtos: {
    moto: {
      titulo: "Moto · Kit 10 sachês",
      de: "R$ 59,90",
      por: "R$ 56,90",
    },
    carro: {
      titulo: "Carro · Kit 5 frascos",
      de: "R$ 149,50",
      por: "R$ 142,00",
    },
  },
} as const;

// ─── Roleta de prêmios (/up) ─────────────────────────────────────────────────
// Variante do upsell pós-compra: em vez do card de desconto direto (/upsell),
// o cliente gira uma roleta. O prêmio que sustenta a página é o mesmo kit com
// 20% off.
//
// O que este arquivo tem é só o DESENHO da roda: os gomos, as artes e o texto
// de cada resultado. Qual gomo sai em cada giro é decidido em
// app/api/roleta/route.ts, que roda no servidor — este módulo é importado pelo
// cliente e vai inteiro para o bundle do navegador.
//
// Os SKUs são os mesmos "UpSell" do /upsell — o desconto é o mesmo, muda só a
// embalagem da oferta. `utm_campaign=roleta` é o que separa as duas no admin.

export type ResgateRoleta =
  /** Vai direto ao checkout do SKU com desconto já no preço. */
  | "checkout"
  /** Fala com o time no WhatsApp levando o código do giro. */
  | "whatsapp"
  /** Não ganhou: segue para a oferta de consolação. */
  | "consolo";

export type PremioRoleta = {
  id: string;
  /**
   * Arte do gomo, em /public/roleta. Normalizada em quadrado, com a ponta da
   * cunha encostada embaixo — é o que faz as cinco encaixarem igual. Prêmio
   * novo exige arte nova no mesmo formato: o gomo não desenha nada sozinho.
   */
  arte: string;
  /** O que a arte diz, em texto. É a legenda que o leitor de tela anuncia. */
  linhas: readonly string[];
  /** Muda a cor do gomo e do card: `nada` é o único vermelho. */
  tom: "oferta" | "premio" | "nada";
  titulo: string;
  descricao: string;
  ctaLabel: string;
  resgate: ResgateRoleta;
};

export const ROLETA = {
  /**
   * Desliga a roleta inteira. Desligada, /up manda para /upsell — que oferece
   * o mesmo kit com 20%, só sem a roda. Nunca 404: o link vai em snippet de
   * pós-compra e em campanha, e some do nosso controle depois de publicado.
   */
  enabled: true,

  /** Para onde vai quem gira e não quer o prêmio. */
  declineHref: "/obrigado",

  /**
   * Duração total do giro, em ms — arranque + rastejo final.
   *
   * É tempo de tensão, não de espera. Quem está olhando não quer que acabe:
   * quer ver o ponteiro chegando perto e não saber onde para.
   */
  duracaoGiroMs: 10000,

  /**
   * Quanto do fim é RASTEJO: a roda quase parando, passando de gomo em gomo
   * devagar o bastante para parecer que ainda pode cair no vizinho.
   */
  duracaoRastejoMs: 3500,

  /**
   * Graus percorridos durante o rastejo. 150° são pouco mais de dois gomos:
   * o ponteiro cruza duas divisórias devagar antes de assentar, que é o que
   * cria o "vai cair uma antes ou uma depois?".
   *
   * Aumentar isto sem aumentar `duracaoRastejoMs` acelera o rastejo e mata o
   * efeito; os dois andam juntos.
   */
  grausRastejo: 150,

  /**
   * Velocidade em que a roda TRAVA, em graus por segundo.
   *
   * Não é zero de propósito. Desacelerando até zero, o último segundo cobre 3°
   * — a roda parece ter parado antes e o fim morre. Chegando ao fim ainda a
   * ~10°/s e travando ali (que é o que um pino faz), o último segundo ainda
   * anda uns 15°, quase um pino: dá um tique final e só então para.
   */
  velocidadeFinalGrausS: 10,

  /**
   * Voltas completas antes de mirar o gomo. Definem a violência do arranque:
   * a velocidade inicial sai delas e da duração, não de um número à parte.
   * Poucas voltas num giro longo = roda mole desde o começo.
   */
  voltasMin: 8,
  voltasMax: 12,

  /**
   * Pinos na borda. Definem o ritmo do clique: um tique a cada 360/pinos graus.
   * O desenho da borda usa o mesmo número, para o som bater com o que se vê.
   */
  pinos: 20,

  /**
   * Ordem HORÁRIA a partir do ponteiro (12h). O primeiro item é o gomo que
   * está sob o ponteiro com a roda parada — mexer na ordem gira o desenho.
   */
  premios: [
    {
      id: "kit20",
      arte: "/roleta/kit20.webp",
      linhas: ["KIT CARBOZÉ", "5 FRASCOS", "20% OFF"],
      tom: "oferta",
      titulo: "20% OFF no Kit CarboZé",
      descricao:
        "O desconto já vem aplicado no preço, com frete grátis — não precisa digitar cupom nenhum.",
      ctaLabel: "Resgatar meus 20% off",
      resgate: "checkout",
    },
    {
      id: "vale200",
      arte: "/roleta/vale200.webp",
      linhas: ["VALE COMBUSTÍVEL", "R$200,00"],
      tom: "premio",
      titulo: "Vale-combustível de R$ 200",
      descricao:
        "Mande o código do seu giro no WhatsApp para o time confirmar o prêmio e combinar como você recebe o vale.",
      ctaLabel: "Falar com o time e resgatar",
      resgate: "whatsapp",
    },
    {
      id: "nada",
      arte: "/roleta/nada.webp",
      linhas: ["NÃO FOI", "DESSA VEZ"],
      tom: "nada",
      titulo: "Não foi dessa vez",
      descricao:
        "A roda parou no gomo vazio. Mas você não sai daqui de mãos abanando: como cliente, seus 20% off no kit continuam de pé.",
      ctaLabel: "Pegar meus 20% off assim mesmo",
      resgate: "consolo",
    },
    {
      id: "vestuario",
      arte: "/roleta/vestuario.webp",
      linhas: ["KIT VESTUÁRIO", "CARBOZÉ", "BONÉ + CASACO"],
      tom: "premio",
      titulo: "Kit vestuário CarboZé",
      descricao:
        "Boné + casaco CarboZé. Mande o código do seu giro no WhatsApp para o time confirmar o tamanho e o endereço de entrega.",
      ctaLabel: "Falar com o time e resgatar",
      resgate: "whatsapp",
    },
    {
      id: "interlagos",
      arte: "/roleta/interlagos.webp",
      linhas: ["VIAGEM PARA", "INTERLAGOS"],
      tom: "premio",
      titulo: "Viagem para Interlagos",
      descricao:
        "Mande o código do seu giro no WhatsApp para o time confirmar o prêmio e combinar as datas com você.",
      ctaLabel: "Falar com o time e resgatar",
      resgate: "whatsapp",
    },
  ] as const satisfies readonly PremioRoleta[],

  /** Checkout do prêmio `kit20` e da consolação do `nada`. */
  checkout: {
    carro: {
      titulo: "Kit 5 frascos 100ml",
      nome: "Kit 5 Frascos",
      quantidade: "1 kit com 5 frascos de 100 ml",
      subtitulo: "Ideal para carro · trata 500 litros",
      de: "R$ 149,50",
      por: "R$ 119,60",
      href: comUtm(NS_UPSELL_CARROS, ROTA.upsell, "roleta"),
    },
    moto: {
      titulo: "Kit 10 sachês 10ml",
      nome: "Kit 10 Sachês",
      quantidade: "1 kit com 10 sachês de 10 ml",
      subtitulo: "Ideal para moto · trata 100 litros",
      de: "R$ 59,90",
      por: "R$ 47,90",
      href: sache(comUtm(NS_UPSELL_MOTOS, ROTA.upsell, "roleta")),
    },
  },
} as const;

/**
 * Compra em 1 clique da Payt, no botão da oferta (depois da etapa de revisão).
 *
 * A Payt só consegue cobrar em 1 clique porque reusa o cartão do pedido que a
 * pessoa ACABOU de fazer — é por isso que isto só existe aqui, no pós-compra,
 * e não numa LP qualquer. Quem chega em /up sem ter comprado pela Payt não tem
 * cartão guardado, e o botão não conclui.
 *
 * `objetos` são os códigos dos produtos no painel da Payt. O preço cobrado é o que
 * ESTIVER LÁ — nada aqui manda no valor. Ao mudar o preço do produto na Payt,
 * mude junto `ROLETA.checkout.*.por`, senão o cartão mostra um valor e a tela
 * mostrou outro.
 */
export const PAYT_ONECLICK: {
  scripts: Record<"carro" | "moto", string>;
  objetos: Record<"carro" | "moto", string | null>;
} = {
  /**
   * Script de cada página de upsell da Payt (o "Upsell ID" do painel). Cada
   * produto tem a sua página na Payt — frasco em /up, sachê em /up/sache —, e
   * o botão carrega o script da página do kit que está na tela.
   */
  scripts: {
    carro: "https://checkout.payt.com.br/multiple-oneclickbuyscript/LYK2ZA.js",
    moto: "https://checkout.payt.com.br/multiple-oneclickbuyscript/LYK2ZA.js",
  },
  /**
   * UM OBJETO POR PRODUTO. O botão sempre dispara o objeto do kit que está na
   * tela (ver lib/ofertaPosCompra.ts) — nunca mostrar um produto e cobrar
   * outro. Kit sem objeto aqui não tem 1 clique: vai pelo checkout normal da
   * Payt, onde a pessoa revisa e paga.
   */
  objetos: {
    /** Kit 5 Frascos 100ml — UpSell 20% (R$ 119,60). */
    carro: "RD33AW-LJA2G7",
    /**
     * Kit 10 Sachês — UpSell 20% (R$ 47,90). Página de upsell própria na Payt,
     * com URL https://carboze.com.br/up/sache. Colar aqui o data-object dela
     * (e o script em `scripts.moto`). Página "Up Sachê" (4EXOQV) na Payt.
     */
    moto: "4EXOQV-R6WN3D",
  },
};

/** Um dos kits que a roleta oferece — o de moto ou o de carro. */
export type KitRoleta = (typeof ROLETA.checkout)[keyof typeof ROLETA.checkout];

/** Link de resgate no WhatsApp, já com o código do giro na mensagem. */
export function resgateWhatsApp(premio: string, codigo: string) {
  const texto = `Olá! Girei a roleta CarboZé e ganhei: ${premio}. Meu código é ${codigo}.`;
  return `${WHATSAPP_URL}?text=${encodeURIComponent(texto)}`;
}
