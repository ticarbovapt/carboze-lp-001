// Mensagens dos disparos de WhatsApp. Usado no servidor (cron/teste) e no
// painel (pré-visualização), então não pode importar nada de servidor.

export const CAMPANHA_FEEDBACK = "feedback_parada_certa";

// A saudação varia por contato (fixa por telefone, para a pré-visualização
// do painel bater com o que é enviado): mensagens 100% idênticas em
// sequência são um dos sinais que o WhatsApp usa para marcar spam.
const SAUDACOES = ["Fala", "Opa", "E aí"];

export function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  if (!p) return "";
  return p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1).toLocaleLowerCase("pt-BR");
}

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function mensagemFeedback(nome: string, telefone: string) {
  const pn = primeiroNome(nome);
  const saudacao = SAUDACOES[hash(telefone) % SAUDACOES.length];
  const abertura = pn ? `${saudacao}, ${pn}!` : `${saudacao}!`;
  return `${abertura} Aqui é do CarboZé! Vimos que você participou do evento do Grupo Carbo com a Parada Certa. 🚗🏍️

A gente quer muito saber: o que você achou do CarboZé? Notou alguma diferença no seu veículo depois da vacina?
Manda um áudio ou vídeo contando, do seu jeito. Os melhores relatos vão pro @ocarboze!`;
}
