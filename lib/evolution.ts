// Cliente do Evolution API — roda SÓ no servidor (rotas /api).
// Nunca importe este arquivo em componente client: a apikey não pode
// chegar ao navegador. As credenciais vêm de variáveis de ambiente.
//
// Variáveis esperadas (Vercel → Project Settings → Environment Variables):
//   EVOLUTION_URL          ex.: http://187.77.247.147:8080
//   EVOLUTION_INSTANCE     ex.: Parada-certa
//   EVOLUTION_APIKEY       token da instância
//   EVOLUTION_API_VERSION  v2 (padrão) ou v1

const URL_BASE = process.env.EVOLUTION_URL;
const INSTANCIA = process.env.EVOLUTION_INSTANCE;
const APIKEY = process.env.EVOLUTION_APIKEY;
const VERSAO = (process.env.EVOLUTION_API_VERSION ?? "v2").toLowerCase();

export function evolutionConfigurado() {
  return Boolean(URL_BASE && INSTANCIA && APIKEY);
}

/** Dados não-sensíveis para diagnóstico (nunca inclui a apikey). */
export function evolutionInfo() {
  return {
    configurado: evolutionConfigurado(),
    versao: VERSAO,
    url: URL_BASE ? URL_BASE.replace(/\/+$/, "") : null,
    instancia: INSTANCIA ?? null,
  };
}

/** Consulta o estado da conexão da instância (não envia mensagem). */
export async function estadoConexao(): Promise<{
  ok: boolean;
  status?: number;
  body?: string;
  erro?: string;
}> {
  if (!evolutionConfigurado()) return { ok: false, erro: "evolution_nao_configurado" };
  const url = `${URL_BASE!.replace(/\/+$/, "")}/instance/connectionState/${INSTANCIA}`;
  try {
    const res = await fetch(url, {
      headers: { apikey: APIKEY! },
      signal: AbortSignal.timeout(8000),
    });
    const body = await res.text().catch(() => "");
    return { ok: res.ok, status: res.status, body: body.slice(0, 500) };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha_conexao" };
  }
}

export type EnvioResultado = {
  ok: boolean;
  status?: number;
  erro?: string;
};

// O corpo do sendText muda entre versões do Evolution: v2 é "plano",
// v1 é aninhado em textMessage/options.
// `delay` = quanto tempo o contato vê "digitando…" antes da mensagem chegar.
function corpoPara(numero: string, texto: string, versao: string, delay: number) {
  return versao === "v1"
    ? {
        number: numero,
        textMessage: { text: texto },
        options: { delay, presence: "composing" },
      }
    : { number: numero, text: texto, delay };
}

async function enviarUma(
  numero: string,
  texto: string,
  versao: string,
  delay: number,
): Promise<EnvioResultado> {
  const url = `${URL_BASE!.replace(/\/+$/, "")}/message/sendText/${INSTANCIA}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: APIKEY! },
      body: JSON.stringify(corpoPara(numero, texto, versao, delay)),
      // o Evolution só responde depois do "digitando…"
      signal: AbortSignal.timeout(8000 + delay),
    });
    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      return { ok: false, status: res.status, erro: detalhe.slice(0, 300) };
    }
    return { ok: true, status: res.status };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha_envio" };
  }
}

/**
 * Envia uma mensagem de texto via Evolution. Best-effort: nunca lança.
 * Tenta o formato da versão configurada e, se tomar 400 (formato errado
 * para esta versão do Evolution), tenta automaticamente o outro formato.
 */
export async function enviarWhatsApp(
  telefone: string,
  texto: string,
  opcoes?: { digitandoMs?: number },
): Promise<EnvioResultado> {
  if (!evolutionConfigurado()) {
    return { ok: false, erro: "evolution_nao_configurado" };
  }

  const numero = telefone.replace(/\D/g, "");
  const primeira = VERSAO === "v1" ? "v1" : "v2";
  const delay = opcoes?.digitandoMs ?? 1200;

  const r = await enviarUma(numero, texto, primeira, delay);
  if (r.ok || r.status !== 400) return r;

  // 400 costuma ser formato incompatível com a versão do servidor.
  const alternativa = primeira === "v1" ? "v2" : "v1";
  return enviarUma(numero, texto, alternativa, delay);
}

// ─── Verificar se números têm WhatsApp ───────────────────────
export type NumeroVerificado = {
  numero: string; // como foi consultado
  existe: boolean;
  numeroWa: string | null; // como o WhatsApp reconhece (ex.: sem o 9 extra)
};

/**
 * Pergunta ao WhatsApp quais números existem (mesmo endpoint no v1 e v2).
 * Mandar mensagem para número inexistente é um dos sinais de disparo em
 * massa, então isso roda antes de qualquer envio.
 */
export async function verificarNumeros(
  numeros: string[],
): Promise<{ ok: boolean; resultados?: NumeroVerificado[]; status?: number; erro?: string }> {
  if (!evolutionConfigurado()) return { ok: false, erro: "evolution_nao_configurado" };
  const consulta = numeros.map((n) => n.replace(/\D/g, ""));
  const url = `${URL_BASE!.replace(/\/+$/, "")}/chat/whatsappNumbers/${INSTANCIA}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: APIKEY! },
      body: JSON.stringify({ numbers: consulta }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      return { ok: false, status: res.status, erro: detalhe.slice(0, 300) };
    }
    const corpo = (await res.json()) as unknown;
    const itens = (Array.isArray(corpo) ? corpo : []) as {
      exists?: boolean;
      jid?: string;
      number?: string;
    }[];
    const resultados = consulta.map((numero, i) => {
      const achado =
        itens.find((it) => String(it.number ?? "").replace(/\D/g, "") === numero) ??
        (itens.length === consulta.length ? itens[i] : undefined);
      const jid = achado?.jid ? achado.jid.split("@")[0].replace(/\D/g, "") : "";
      return { numero, existe: Boolean(achado?.exists), numeroWa: jid || null };
    });
    return { ok: true, resultados };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha_verificacao" };
  }
}

// ─── Envio de imagem (voucher) ───────────────────────────────
function corpoMediaPara(numero: string, url: string, legenda: string, versao: string) {
  return versao === "v1"
    ? {
        number: numero,
        options: { delay: 1200, presence: "composing" },
        mediaMessage: {
          mediatype: "image",
          media: url,
          caption: legenda,
          fileName: "voucher.png",
        },
      }
    : {
        number: numero,
        mediatype: "image",
        mimetype: "image/png",
        media: url,
        caption: legenda,
        fileName: "voucher.png",
      };
}

async function enviarMediaUma(
  numero: string,
  url: string,
  legenda: string,
  versao: string,
): Promise<EnvioResultado> {
  const endpoint = `${URL_BASE!.replace(/\/+$/, "")}/message/sendMedia/${INSTANCIA}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: APIKEY! },
      body: JSON.stringify(corpoMediaPara(numero, url, legenda, versao)),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      return { ok: false, status: res.status, erro: detalhe.slice(0, 300) };
    }
    return { ok: true, status: res.status };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha_envio" };
  }
}

/** Envia uma imagem (por URL) com legenda. Fallback de formato v1/v2. */
export async function enviarImagemWhatsApp(
  telefone: string,
  url: string,
  legenda: string,
): Promise<EnvioResultado> {
  if (!evolutionConfigurado()) {
    return { ok: false, erro: "evolution_nao_configurado" };
  }
  const numero = telefone.replace(/\D/g, "");
  const primeira = VERSAO === "v1" ? "v1" : "v2";
  const r = await enviarMediaUma(numero, url, legenda, primeira);
  if (r.ok || r.status !== 400) return r;
  const alternativa = primeira === "v1" ? "v2" : "v1";
  return enviarMediaUma(numero, url, legenda, alternativa);
}
