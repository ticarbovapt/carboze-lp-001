"use client";

import Image from "next/image";
import { useState, useEffect, useCallback, useMemo, FormEvent } from "react";
import { callRpc } from "@/lib/supabase";
import { CAMPANHA_FEEDBACK, mensagemFeedback } from "@/lib/disparoMensagens";

const CAMPANHA = CAMPANHA_FEEDBACK;
const CHAVE_SESSAO = "pc_admin_senha"; // mesma do painel da Parada Certa
const GRAD = "linear-gradient(100deg, #2b7fe4, #1fae4d)";

// Espelha o ritmo do cron (app/api/disparos/cron) para estimar o tempo.
const SEG_POR_MSG = 115; // intervalo médio + alinhamento do cron + "digitando…"
const LOTE = 20;
const PAUSA_LOTE_SEG = 450;

type Linha = {
  telefone: string;
  nome: string;
  origem: "recebermeucarboze" | "parada_certa" | "ambos";
  incluir: boolean;
  alerta: string | null;
  whatsapp: "ok" | "nao_existe" | null;
  numero_wa: string | null;
  status: "pendente" | "enviando" | "enviado" | "erro";
  erro: string | null;
  enviado_em: string | null;
};
type Controle = {
  ativo: boolean;
  proxima_em: string;
  enviadas_lote: number;
  erros_seguidos: number;
  agora: string;
};
type ListarResp = { ok: boolean; controle?: Controle | null; linhas?: Linha[] };
type Filtro = "todos" | "vao" | "fora" | "enviados" | "erros";

function formatarTelefone(t: string) {
  const d = t.replace(/\D/g, "");
  const s = d.startsWith("55") && d.length > 11 ? d.slice(2) : d;
  if (s.length === 11) return `(${s.slice(0, 2)}) ${s.slice(2, 7)}-${s.slice(7)}`;
  if (s.length === 10) return `(${s.slice(0, 2)}) ${s.slice(2, 6)}-${s.slice(6)}`;
  return t;
}

function duracao(seg: number) {
  const m = Math.max(0, Math.round(seg / 60));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}

// Janela de envio do cron: seg–sáb, 9h–19h em Natal.
function dentroDaJanela() {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Recife",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const dia = partes.find((p) => p.type === "weekday")?.value;
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  return dia !== "Sun" && hora >= 9 && hora < 19;
}

export default function DisparosClient() {
  const [senha, setSenha] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [erroLogin, setErroLogin] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [controle, setControle] = useState<Controle | null>(null);
  const [buscadoEm, setBuscadoEm] = useState(0);
  const [conexao, setConexao] = useState<"verificando" | "open" | "fechada">("verificando");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [aberto, setAberto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState("");
  const [telTeste, setTelTeste] = useState("");
  const [agora, setAgora] = useState(() => Date.now());

  const carregar = useCallback(async (s: string) => {
    const r = await callRpc<ListarResp>("disparo_listar", { p_campanha: CAMPANHA, p_senha: s });
    if (!r?.ok) return false;
    setLinhas(r.linhas ?? []);
    setControle(r.controle ?? null);
    setBuscadoEm(Date.now());
    return true;
  }, []);

  const entrar = useCallback(
    async (s: string) => {
      setErroLogin("");
      try {
        const m = await callRpc<{ ok: boolean }>("disparo_montar", { p_campanha: CAMPANHA, p_senha: s });
        if (!m?.ok) {
          setErroLogin("Senha incorreta.");
          return;
        }
        await carregar(s);
        setAutenticado(true);
        try {
          sessionStorage.setItem(CHAVE_SESSAO, s);
        } catch {
          /* noop */
        }
      } catch {
        setErroLogin("Não foi possível carregar agora. Tente novamente.");
      }
    },
    [carregar],
  );

  useEffect(() => {
    let s = "";
    try {
      s = sessionStorage.getItem(CHAVE_SESSAO) ?? "";
    } catch {
      s = "";
    }
    if (s) {
      setSenha(s);
      entrar(s);
    }
  }, [entrar]);

  const checarConexao = useCallback(async () => {
    setConexao("verificando");
    try {
      const r = await fetch("/api/parada-certa/evolution-status", { cache: "no-store" });
      const j = (await r.json()) as { conexao?: { body?: string } };
      const estado = /"state"\s*:\s*"(\w+)"/.exec(j.conexao?.body ?? "")?.[1];
      setConexao(estado === "open" ? "open" : "fechada");
    } catch {
      setConexao("fechada");
    }
  }, []);

  // Ao vivo: lista a cada 10s, relógio a cada 1s.
  useEffect(() => {
    if (!autenticado) return;
    checarConexao();
    const id = setInterval(() => {
      if (!document.hidden) carregar(senha).catch(() => {});
    }, 10000);
    const relogio = setInterval(() => setAgora(Date.now()), 1000);
    return () => {
      clearInterval(id);
      clearInterval(relogio);
    };
  }, [autenticado, senha, carregar, checarConexao]);

  const n = useMemo(() => {
    const vaoReceber = linhas.filter((l) => l.incluir && l.whatsapp === "ok");
    return {
      total: linhas.length,
      incluidos: linhas.filter((l) => l.incluir).length,
      semVerificar: linhas.filter((l) => l.incluir && !l.whatsapp).length,
      semWhatsapp: linhas.filter((l) => l.whatsapp === "nao_existe").length,
      restantes: vaoReceber.filter((l) => l.status === "pendente").length,
      enviados: linhas.filter((l) => l.status === "enviado").length,
      erros: linhas.filter((l) => l.status === "erro").length,
    };
  }, [linhas]);

  const visiveis = useMemo(() => {
    switch (filtro) {
      case "vao":
        return linhas.filter((l) => l.incluir && l.whatsapp === "ok" && l.status === "pendente");
      case "fora":
        return linhas.filter((l) => !l.incluir || l.whatsapp === "nao_existe");
      case "enviados":
        return linhas.filter((l) => l.status === "enviado");
      case "erros":
        return linhas.filter((l) => l.status === "erro");
      default:
        return linhas;
    }
  }, [linhas, filtro]);

  async function acao(rotulo: string, fn: () => Promise<void>) {
    setOcupado(rotulo);
    setAviso("");
    try {
      await fn();
      await carregar(senha);
    } catch {
      setAviso("Algo deu errado. Tente novamente.");
    } finally {
      setOcupado("");
    }
  }

  function alternarIncluir(l: Linha) {
    setLinhas((ls) => ls.map((x) => (x.telefone === l.telefone ? { ...x, incluir: !l.incluir } : x)));
    acao("", async () => {
      await callRpc("disparo_set_incluir", {
        p_campanha: CAMPANHA,
        p_telefone: l.telefone,
        p_incluir: !l.incluir,
        p_senha: senha,
      });
    });
  }

  function verificar() {
    acao("verificar", async () => {
      const r = await fetch("/api/disparos/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha, campanha: CAMPANHA }),
      });
      const j = (await r.json()) as { ok: boolean; com_whatsapp?: number; sem_whatsapp?: number };
      if (!j.ok) throw new Error("verificar");
      setAviso(
        `Verificação concluída: ${j.com_whatsapp ?? 0} com WhatsApp, ${j.sem_whatsapp ?? 0} sem WhatsApp.`,
      );
    });
  }

  function enviarTeste(e: FormEvent) {
    e.preventDefault();
    if (!telTeste.trim()) return;
    acao("teste", async () => {
      const r = await fetch("/api/disparos/teste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha, campanha: CAMPANHA, telefone: telTeste }),
      });
      const j = (await r.json()) as { ok: boolean };
      if (!j.ok) throw new Error("teste");
      setAviso("Teste enviado! Confira no seu WhatsApp como a mensagem chegou.");
    });
  }

  function iniciar() {
    const msg =
      `Iniciar o disparo para ${n.restantes} pessoa${n.restantes === 1 ? "" : "s"}?\n\n` +
      `Vai 1 mensagem por vez, devagar (~${duracao(estimativaSeg)} no total, só seg–sáb das 9h às 19h). ` +
      `Você pode pausar a qualquer momento.`;
    if (!window.confirm(msg)) return;
    acao("iniciar", async () => {
      await callRpc("disparo_controle", { p_campanha: CAMPANHA, p_ativo: true, p_senha: senha });
    });
  }

  function pausar() {
    acao("pausar", async () => {
      await callRpc("disparo_controle", { p_campanha: CAMPANHA, p_ativo: false, p_senha: senha });
    });
  }

  function reenviar(l: Linha) {
    acao("", async () => {
      await callRpc("disparo_reenviar", { p_campanha: CAMPANHA, p_telefone: l.telefone, p_senha: senha });
    });
  }

  function sair() {
    try {
      sessionStorage.removeItem(CHAVE_SESSAO);
    } catch {
      /* noop */
    }
    setAutenticado(false);
    setSenha("");
  }

  /* ─── Login ──────────────────────────────────────────────── */
  if (!autenticado) {
    function onLogin(e: FormEvent) {
      e.preventDefault();
      if (senha.trim()) entrar(senha.trim());
    }
    return (
      <main className="flex min-h-dvh flex-col bg-[#dce2e9]">
        <Header />
        <section className="flex flex-1 items-center justify-center px-5 py-10">
          <form
            onSubmit={onLogin}
            className="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-7 shadow-[0_14px_44px_-16px_rgba(20,40,70,0.28)]"
          >
            <h1 className="font-[family-name:var(--font-basement)] text-xl font-extrabold uppercase text-carbo-grafite">
              Disparos de WhatsApp
            </h1>
            <p className="mt-1 text-sm text-carbo-grafite/55">Feedback pós-evento · Parada Certa</p>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Senha de acesso"
              className="mt-6 w-full rounded-xl border border-gray-200 bg-white px-4 py-3.5 text-[15px] text-carbo-grafite focus:border-carbo-azul focus:outline-none focus:ring-2 focus:ring-carbo-azul/15"
            />
            {erroLogin && <p className="mt-3 text-sm font-medium text-red-600">{erroLogin}</p>}
            <button
              type="submit"
              style={{ backgroundImage: GRAD }}
              className="mt-5 w-full rounded-xl py-3.5 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase tracking-wide text-white transition hover:brightness-105"
            >
              Entrar
            </button>
          </form>
        </section>
      </main>
    );
  }

  /* ─── Painel ─────────────────────────────────────────────── */
  const ativo = !!controle?.ativo;
  const concluida = !ativo && n.restantes === 0 && n.enviados > 0;
  const pausas = Math.floor((n.enviados + n.restantes) / LOTE) - Math.floor(n.enviados / LOTE);
  const estimativaSeg = n.restantes * SEG_POR_MSG + Math.max(0, pausas) * PAUSA_LOTE_SEG;
  const janela = dentroDaJanela();
  const faltaSeg = controle
    ? Math.max(
        0,
        Math.round(
          (Date.parse(controle.proxima_em) - Date.parse(controle.agora) - (agora - buscadoEm)) / 1000,
        ),
      )
    : 0;
  const exemplo = linhas.find((l) => l.incluir && l.whatsapp === "ok") ?? linhas[0];
  const podeIniciar = !ativo && n.restantes > 0 && conexao !== "fechada" && !ocupado;

  return (
    <main className="flex min-h-dvh flex-col bg-[#dce2e9]">
      <Header />

      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <a href="/parada-certa/admin" className="text-xs font-semibold text-carbo-azul hover:underline">
              ← Painel da Parada Certa
            </a>
            <h1 className="mt-1 font-[family-name:var(--font-basement)] text-2xl font-extrabold uppercase text-carbo-grafite">
              Disparos
            </h1>
            <p className="text-sm text-carbo-grafite/55">Feedback pós-evento — o que acharam do CarboZé</p>
          </div>
          <div className="flex items-center gap-2">
            <BotaoAcao onClick={() => carregar(senha)}>Atualizar</BotaoAcao>
            <button
              onClick={sair}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-carbo-grafite/50 hover:text-carbo-grafite"
            >
              Sair
            </button>
          </div>
        </div>

        {/* Status */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
          <Chip
            cor={conexao === "open" ? "verde" : conexao === "fechada" ? "vermelho" : "cinza"}
            texto={
              conexao === "open"
                ? "WhatsApp conectado"
                : conexao === "fechada"
                  ? "WhatsApp desconectado"
                  : "Checando WhatsApp…"
            }
          />
          <Chip
            cor={ativo ? "verde" : concluida ? "azul" : "cinza"}
            texto={ativo ? "Disparo rodando" : concluida ? "Disparo concluído" : "Disparo parado"}
            pulsando={ativo}
          />
          {ativo && janela && (
            <span className="text-carbo-grafite/60">
              próximo envio {faltaSeg > 0 ? `em ~${duracao(faltaSeg)}` : "a qualquer momento"}
            </span>
          )}
          {ativo && !janela && (
            <span className="font-medium text-amber-700">
              Fora do horário (seg–sáb, 9h–19h) — continua sozinho na próxima janela
            </span>
          )}
          {controle && controle.erros_seguidos >= 3 && !ativo && (
            <span className="font-medium text-red-600">
              Pausado sozinho após 3 erros seguidos — confira o WhatsApp antes de retomar
            </span>
          )}
        </div>

        {/* Números */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile rotulo="Vão receber" valor={String(n.restantes + n.enviados)} sub={`de ${n.total} na lista`} />
          <Tile rotulo="Enviadas" valor={String(n.enviados)} cor="#1fae4d" />
          <Tile rotulo="Faltam" valor={String(n.restantes)} sub={n.restantes ? `~${duracao(estimativaSeg)}` : undefined} />
          <Tile rotulo="Erros" valor={String(n.erros)} cor={n.erros ? "#dc2626" : undefined} />
        </div>

        {/* Passo a passo */}
        <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_8px_30px_-18px_rgba(20,40,70,0.25)]">
          <Passo n={1} titulo="Confira a lista">
            Desmarque quem não deve receber. Números com DDD de fora do RN ou fora do padrão já vêm
            desmarcados para você conferir.
          </Passo>

          <Passo n={2} titulo="Verifique os números no WhatsApp">
            <span>
              Mensagem para número sem WhatsApp é um dos maiores gatilhos de bloqueio — esses ficam de fora.
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <BotaoAcao onClick={verificar} disabled={!!ocupado || n.semVerificar === 0 || conexao === "fechada"}>
                {ocupado === "verificar" ? "Verificando…" : "Verificar números"}
              </BotaoAcao>
              <span className="text-xs text-carbo-grafite/55">
                {n.semVerificar > 0
                  ? `${n.semVerificar} marcado${n.semVerificar === 1 ? "" : "s"} ainda sem verificar`
                  : "Todos verificados ✓"}
                {n.semWhatsapp > 0 && ` · ${n.semWhatsapp} sem WhatsApp`}
              </span>
            </div>
          </Passo>

          <Passo n={3} titulo="Mande um teste para você">
            <form onSubmit={enviarTeste} className="mt-1 flex flex-wrap gap-2">
              <input
                value={telTeste}
                onChange={(e) => setTelTeste(e.target.value)}
                placeholder="Seu WhatsApp com DDD"
                inputMode="tel"
                className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-carbo-grafite focus:border-carbo-azul focus:outline-none"
              />
              <button
                type="submit"
                disabled={!!ocupado || conexao === "fechada"}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-carbo-grafite hover:border-carbo-azul disabled:opacity-40"
              >
                {ocupado === "teste" ? "Enviando…" : "Enviar teste"}
              </button>
            </form>
          </Passo>

          <Passo n={4} titulo="Inicie o disparo" ultimo>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {ativo ? (
                <button
                  onClick={pausar}
                  disabled={!!ocupado}
                  className="rounded-xl border-2 border-amber-500 px-5 py-2.5 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase text-amber-600 hover:bg-amber-50 disabled:opacity-50"
                >
                  {ocupado === "pausar" ? "Pausando…" : "Pausar"}
                </button>
              ) : (
                <button
                  onClick={iniciar}
                  disabled={!podeIniciar}
                  style={{ backgroundImage: GRAD }}
                  className="rounded-xl px-5 py-2.5 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase text-white transition hover:brightness-105 disabled:opacity-40"
                >
                  {ocupado === "iniciar"
                    ? "Iniciando…"
                    : n.enviados > 0
                      ? `Retomar (${n.restantes})`
                      : `Iniciar disparo (${n.restantes})`}
                </button>
              )}
              {!ativo && n.restantes === 0 && n.semVerificar > 0 && (
                <span className="text-xs text-carbo-grafite/55">Verifique os números primeiro (passo 2).</span>
              )}
            </div>
            <ul className="mt-3 space-y-0.5 text-xs text-carbo-grafite/55">
              <li>• 1 mensagem por vez, intervalo aleatório (~1 a 2,5 min) com “digitando…” antes</li>
              <li>• Pausa de 5–10 min a cada {LOTE} mensagens</li>
              <li>• Só envia de segunda a sábado, das 9h às 19h</li>
              <li>• Para sozinho se der 3 erros seguidos · ninguém recebe duas vezes</li>
              <li>• Pode fechar esta tela: o envio roda no servidor</li>
            </ul>
          </Passo>

          {aviso && <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-sm text-carbo-grafite">{aviso}</p>}
        </div>

        {/* Prévia */}
        {exemplo && (
          <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_8px_30px_-18px_rgba(20,40,70,0.25)]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-carbo-grafite/50">
              Prévia — como chega para {exemplo.nome.split(/\s+/)[0]}
            </p>
            <Balao texto={mensagemFeedback(exemplo.nome, exemplo.telefone)} />
            <p className="mt-2 text-xs text-carbo-grafite/45">
              A saudação alterna entre “Fala”, “Opa” e “E aí” e cada um recebe com o próprio nome. Clique em
              alguém da lista para ver a mensagem exata dele.
            </p>
          </div>
        )}

        {/* Lista */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              ["todos", `Todos (${n.total})`],
              ["vao", `Vão receber (${n.restantes})`],
              ["fora", "Fora da lista"],
              ["enviados", `Enviados (${n.enviados})`],
              ["erros", `Erros (${n.erros})`],
            ] as [Filtro, string][]
          ).map(([f, rotulo]) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                filtro === f ? "bg-carbo-grafite text-white" : "bg-white text-carbo-grafite/70 hover:text-carbo-grafite"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <div className="mt-2 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_-18px_rgba(20,40,70,0.25)]">
          {visiveis.length === 0 ? (
            <p className="p-6 text-center text-sm text-carbo-grafite/50">Ninguém aqui.</p>
          ) : (
            visiveis.map((l) => {
              const travado = l.status !== "pendente";
              return (
                <div key={l.telefone} className="border-b border-gray-100 last:border-0">
                  <div className="flex items-start gap-3 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={l.incluir}
                      disabled={travado}
                      onChange={() => alternarIncluir(l)}
                      className="mt-1 h-4 w-4 accent-[#1fae4d]"
                      aria-label={`Incluir ${l.nome}`}
                    />
                    <button
                      onClick={() => setAberto(aberto === l.telefone ? null : l.telefone)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className={`truncate font-semibold ${l.incluir ? "text-carbo-grafite" : "text-carbo-grafite/40 line-through"}`}>
                        {l.nome}
                      </p>
                      <p className="text-[13px] text-carbo-grafite/60">
                        {formatarTelefone(l.telefone)}
                        <span className="ml-2 text-[11px] text-carbo-grafite/40">
                          {l.origem === "ambos"
                            ? "Parada Certa + Receba meu CarboZé"
                            : l.origem === "parada_certa"
                              ? "Parada Certa"
                              : "Receba meu CarboZé"}
                        </span>
                      </p>
                      {l.alerta && <p className="mt-0.5 text-[12px] font-medium text-amber-700">⚠ {l.alerta}</p>}
                      {l.erro && <p className="mt-0.5 text-[12px] text-red-600">{l.erro}</p>}
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusChip l={l} />
                      {l.status === "erro" && (
                        <button
                          onClick={() => reenviar(l)}
                          className="text-[11px] font-semibold text-carbo-azul hover:underline"
                        >
                          Reenviar
                        </button>
                      )}
                    </div>
                  </div>
                  {aberto === l.telefone && (
                    <div className="px-4 pb-4 pl-11">
                      <Balao texto={mensagemFeedback(l.nome, l.telefone)} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}

/* ─── Peças ──────────────────────────────────────────────────── */
function StatusChip({ l }: { l: Linha }) {
  if (l.status === "enviado") return <Chip cor="verde" texto={`Enviado ${l.enviado_em ?? ""}`.trim()} />;
  if (l.status === "enviando") return <Chip cor="azul" texto="Enviando…" pulsando />;
  if (l.status === "erro") return <Chip cor="vermelho" texto="Erro" />;
  if (l.whatsapp === "nao_existe") return <Chip cor="vermelho" texto="Sem WhatsApp" />;
  if (!l.incluir) return <Chip cor="cinza" texto="Fora" />;
  if (l.whatsapp === "ok") return <Chip cor="verde" texto="Na fila" />;
  return <Chip cor="cinza" texto="Não verificado" />;
}

function Chip({
  cor,
  texto,
  pulsando,
}: {
  cor: "verde" | "vermelho" | "azul" | "cinza";
  texto: string;
  pulsando?: boolean;
}) {
  const estilos = {
    verde: "bg-green-50 text-green-700",
    vermelho: "bg-red-50 text-red-700",
    azul: "bg-blue-50 text-blue-700",
    cinza: "bg-gray-100 text-gray-500",
  }[cor];
  const ponto = { verde: "bg-green-500", vermelho: "bg-red-500", azul: "bg-blue-500", cinza: "bg-gray-400" }[cor];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${estilos}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ponto} ${pulsando ? "animate-pulse" : ""}`} />
      {texto}
    </span>
  );
}

function Passo({
  n,
  titulo,
  ultimo,
  children,
}: {
  n: number;
  titulo: string;
  ultimo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex gap-3 ${ultimo ? "" : "mb-4 border-b border-gray-100 pb-4"}`}>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
        style={{ backgroundImage: GRAD }}
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 text-sm text-carbo-grafite/70">
        <p className="font-semibold text-carbo-grafite">{titulo}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </div>
  );
}

function Balao({ texto }: { texto: string }) {
  return (
    <div className="mt-2 max-w-md whitespace-pre-line rounded-2xl rounded-tl-sm bg-[#dcf8c6] px-4 py-3 text-[14px] leading-relaxed text-[#111b21]">
      {texto}
    </div>
  );
}

function Tile({ rotulo, valor, sub, cor }: { rotulo: string; valor: string; sub?: string; cor?: string }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-[0_8px_30px_-18px_rgba(20,40,70,0.25)]">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-carbo-grafite/50">{rotulo}</p>
      <p
        className="mt-1 font-[family-name:var(--font-basement)] text-2xl font-extrabold text-carbo-grafite"
        style={cor ? { color: cor } : undefined}
      >
        {valor}
      </p>
      {sub && <p className="text-xs text-carbo-grafite/45">{sub}</p>}
    </div>
  );
}

function BotaoAcao({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-carbo-grafite transition hover:border-carbo-azul disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Header() {
  return (
    <header className="w-full border-b border-gray-100 bg-white">
      <div className="mx-auto flex max-w-3xl items-center justify-center px-5 py-4">
        <Image src="/grupocarbo-logo.png" alt="Grupo Carbo" width={863} height={93} priority className="h-7 w-auto" />
      </div>
    </header>
  );
}
