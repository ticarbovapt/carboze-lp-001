// Cálculo das chances da roleta e sorteio.
// Roda no servidor (rota /api/promo/girar) e no admin (chance ao vivo).
//
// MODO AUTOMÁTICO (padrão): a roleta lê o ritmo real de giros e se ajusta
// sozinha. A cada giro ela estima quantos giros ainda devem acontecer até o
// fim da promo (ritmo × horas restantes) e "mira" em zerar o estoque no fim:
//  - muita gente girando -> ritma a saída pros prêmios durarem o período;
//  - pouca gente         -> abre a mão e empurra os prêmios de maior
//                           prioridade, pra não sobrar o que é caro.
// Os modos fixos (baixo/normal/alto) existem só como ajuste manual.

export type PremioEstado = {
  slug: string;
  nome: string;
  tipo: string; // premio | vale | tente | nada
  estoque: number | null;
  estoque_inicial: number | null;
  chance_base: number; // compat (não usado)
  /** Quanto o sorteio empurra este prêmio quando sobra estoque. 1 = normal. */
  prioridade?: number | null;
};

export type Modo = "auto" | "baixo" | "normal" | "alto";

export type ContextoSorteio = {
  /** Giro extra de quem tirou "Gire +1". */
  extra: boolean;
  modo: Modo;
  /** Giros por hora, na média desde o início da promo. */
  ritmo: number;
  /** Horas até o fim da promo. */
  horasRestantes: number;
  /** Fração do período da promo que já passou (0 a 1). */
  progresso: number;
};

// Modos fixos (ajuste manual).
const CFG: Record<Exclude<Modo, "auto">, { nadaIni: number; nadaFim: number; tente: number; k: number }> = {
  baixo: { nadaIni: 0.03, nadaFim: 0.02, tente: 0.06, k: 1.6 },
  normal: { nadaIni: 0.08, nadaFim: 0.03, tente: 0.08, k: 0.7 },
  alto: { nadaIni: 0.14, nadaFim: 0.06, tente: 0.1, k: 0 },
};

// Automático
const AUTO_TENTE = 0.06;
const AUTO_NADA = 0.04; // piso de "não foi" quando há folga
const AUTO_K = 1.4; // ênfase na prioridade quando sobra estoque

const NADA_EXTRA = 0.04;
const TENTE_EXTRA = 0;

const ehReal = (p: PremioEstado) => p.tipo === "premio" || p.tipo === "vale";
const prioridade = (p: PremioEstado) => Number(p.prioridade ?? 1) || 1;

/** Rótulo amigável do movimento, a partir do ritmo (giros/h). */
export function rotuloFluxo(ritmo: number): string {
  if (ritmo < 3) return "baixo";
  if (ritmo < 15) return "médio";
  return "alto";
}

function chancesFixo(premios: PremioEstado[], ctx: ContextoSorteio, modo: Exclude<Modo, "auto">) {
  const cfg = CFG[modo];
  const prog = Math.min(1, Math.max(0, ctx.progresso));
  const nada = ctx.extra ? NADA_EXTRA : cfg.nadaIni - (cfg.nadaIni - cfg.nadaFim) * prog;
  const tente = ctx.extra ? TENTE_EXTRA : cfg.tente;
  const orcamento = Math.max(0, 1 - nada - tente);

  const pesos: Record<string, number> = {};
  let soma = 0;
  for (const p of premios) {
    if (!ehReal(p)) continue;
    pesos[p.slug] = Math.max(0, p.estoque ?? 0) * Math.pow(prioridade(p), cfg.k);
    soma += pesos[p.slug];
  }
  const ch: Record<string, number> = {};
  if (soma <= 0) {
    ch.tente = tente;
    ch.nada = Math.max(0, 1 - tente);
    return ch;
  }
  for (const s of Object.keys(pesos)) ch[s] = (pesos[s] / soma) * orcamento;
  ch.tente = tente;
  ch.nada = nada;
  return ch;
}

function chancesAuto(premios: PremioEstado[], ctx: ContextoSorteio) {
  const tente = ctx.extra ? TENTE_EXTRA : AUTO_TENTE;
  const nadaPiso = ctx.extra ? NADA_EXTRA : AUTO_NADA;
  const winCap = Math.max(0, 1 - nadaPiso - tente);
  const girosRestantes = Math.max(0, ctx.ritmo) * Math.max(0, ctx.horasRestantes);

  const est: Record<string, number> = {};
  let temEstoque = false;
  for (const p of premios) {
    if (!ehReal(p)) continue;
    est[p.slug] = Math.max(0, p.estoque ?? 0);
    if (est[p.slug] > 0) temEstoque = true;
  }
  const ch: Record<string, number> = {};
  if (!temEstoque) {
    ch.tente = tente;
    ch.nada = Math.max(0, 1 - tente);
    return ch;
  }

  // Alvo pra zerar cada prêmio no fim: estoque / giros restantes.
  const paced = girosRestantes > 0.5;
  let somaAlvo = 0;
  const alvo: Record<string, number> = {};
  if (paced) {
    for (const s of Object.keys(est)) {
      alvo[s] = est[s] / girosRestantes;
      somaAlvo += alvo[s];
    }
  }

  if (paced && somaAlvo <= winCap) {
    // MUITA GENTE: ritma a saída pra não acabar antes do fim; o "não foi"
    // fica com a folga, espalhado pelo período.
    for (const s of Object.keys(alvo)) ch[s] = alvo[s];
    ch.tente = tente;
    ch.nada = Math.max(nadaPiso, 1 - somaAlvo - tente);
    return ch;
  }

  // POUCA GENTE (sobra estoque): distribui o orçamento de vitória pela
  // prioridade, pra esvaziar o que é mais valioso. "Não foi" no piso.
  let soma = 0;
  const pesos: Record<string, number> = {};
  const porSlug = new Map(premios.map((p) => [p.slug, p]));
  for (const s of Object.keys(est)) {
    pesos[s] = est[s] * Math.pow(prioridade(porSlug.get(s)!), AUTO_K);
    soma += pesos[s];
  }
  for (const s of Object.keys(pesos)) ch[s] = soma > 0 ? (pesos[s] / soma) * winCap : 0;
  ch.tente = tente;
  ch.nada = nadaPiso;
  return ch;
}

/** Chances (fração 0..1) por slug, somando ~1. */
export function calcularChances(premios: PremioEstado[], ctx: ContextoSorteio): Record<string, number> {
  if (ctx.modo === "auto" || !(ctx.modo in CFG)) return chancesAuto(premios, ctx);
  return chancesFixo(premios, ctx, ctx.modo as Exclude<Modo, "auto">);
}

/** Sorteia um slug com base nas chances (fração). */
export function sortear(chances: Record<string, number>, rnd = Math.random()): string {
  let acc = 0;
  for (const slug of Object.keys(chances)) {
    acc += chances[slug];
    if (rnd < acc) return slug;
  }
  return "nada";
}
