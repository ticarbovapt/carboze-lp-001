"use client";

import { useState, useEffect, useCallback, useMemo, FormEvent } from "react";
import { callRpc } from "@/lib/supabase";
import { formatarCelular } from "@/lib/telefoneBR";
import { calcularChances, rotuloFluxo, type PremioEstado, type Modo } from "@/lib/roletaChances";

const CHAVE = "roleta_admin_senha";
const VERDE = "#a9da00";

type Premio = PremioEstado & { ordem: number; saidos_total: number; saidos_hora: number };
type Cadastro = {
  nome: string;
  telefone: string;
  criado_em: string;
  resultado: string | null;
  tipo: string | null;
  codigo: string | null;
};
type Painel = {
  ok: boolean;
  config?: { ativo: boolean; aberta: boolean; inicio: string | null; fim: string | null; agora: string };
  modo?: Modo;
  ritmo?: number;
  horas_restantes?: number;
  progresso?: number;
  total_giros?: number;
  premios?: Premio[];
  cadastros?: Cadastro[];
};

function dataHora(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Recife",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function faltam(horas: number) {
  if (horas <= 0) return "encerrada";
  const d = Math.floor(horas / 24);
  const h = Math.floor(horas % 24);
  return d > 0 ? `faltam ${d}d ${h}h` : `faltam ${h}h${String(Math.round((horas % 1) * 60)).padStart(2, "0")}`;
}

function baixar(nome: string, conteudo: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function PromoAdminClient() {
  const [senha, setSenha] = useState("");
  const [dados, setDados] = useState<Painel | null>(null);
  const [erroLogin, setErroLogin] = useState("");
  const [busca, setBusca] = useState("");
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async (s: string) => {
    const r = await callRpc<Painel>("promo_admin", { p_senha: s });
    if (!r?.ok) return false;
    setDados(r);
    return true;
  }, []);

  const entrar = useCallback(
    async (s: string) => {
      setErroLogin("");
      try {
        if (await carregar(s)) {
          try {
            sessionStorage.setItem(CHAVE, s);
          } catch {
            /* noop */
          }
        } else setErroLogin("Senha incorreta.");
      } catch {
        setErroLogin("Não foi possível entrar. Tente novamente.");
      }
    },
    [carregar],
  );

  useEffect(() => {
    let s = "";
    try {
      s = sessionStorage.getItem(CHAVE) ?? "";
    } catch {
      s = "";
    }
    if (s) {
      setSenha(s);
      entrar(s);
    }
  }, [entrar]);

  // Ao vivo
  useEffect(() => {
    if (!dados) return;
    const id = setInterval(() => {
      if (!document.hidden) carregar(senha).catch(() => {});
    }, 10000);
    return () => clearInterval(id);
  }, [dados, senha, carregar]);

  const cadastros = dados?.cadastros ?? [];
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    if (!q) return cadastros;
    return cadastros.filter((c) => c.nome.toLowerCase().includes(q) || (qd && c.telefone.includes(qd)));
  }, [cadastros, busca]);

  async function acao(fn: () => Promise<unknown>) {
    setOcupado(true);
    try {
      await fn();
      await carregar(senha);
    } finally {
      setOcupado(false);
    }
  }

  /* ─── Login ──────────────────────────────────────────────── */
  if (!dados) {
    function onLogin(e: FormEvent) {
      e.preventDefault();
      if (senha.trim()) entrar(senha.trim());
    }
    return (
      <main className="flex min-h-dvh items-center justify-center bg-verde-escuro p-5 text-white">
        <form onSubmit={onLogin} className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.05] p-7">
          <p className="font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] text-limao">
            Promoção CarboZé
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-basement)] text-2xl font-extrabold uppercase">Painel da promo</h1>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Senha de acesso"
            className="mt-5 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-white placeholder-white/30 focus:border-limao focus:outline-none"
          />
          {erroLogin && <p className="mt-3 text-sm font-medium text-red-300">{erroLogin}</p>}
          <button
            type="submit"
            className="mt-5 w-full rounded-xl bg-limao py-3.5 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase tracking-wide text-verde-escuro"
          >
            Entrar
          </button>
        </form>
      </main>
    );
  }

  /* ─── Painel ─────────────────────────────────────────────── */
  const cfg = dados.config;
  const premios = dados.premios ?? [];
  const modo: Modo = dados.modo ?? "auto";
  const ritmo = Number(dados.ritmo ?? 0);
  const horasRestantes = Number(dados.horas_restantes ?? 0);
  const totalGiros = dados.total_giros ?? 0;
  const chances = calcularChances(premios, {
    extra: false,
    modo,
    ritmo,
    horasRestantes,
    progresso: Number(dados.progresso ?? 0),
  });
  const girosFuturos = ritmo * horasRestantes;
  const projPronta = totalGiros >= 5 && horasRestantes > 0.1;
  const giraram = cadastros.filter((c) => c.resultado).length;
  const premiados = cadastros.filter((c) => c.tipo === "premio" || c.tipo === "vale").length;

  function sobraPrev(p: Premio) {
    return Math.max(0, Math.round((p.estoque ?? 0) - girosFuturos * (chances[p.slug] ?? 0)));
  }

  function alternarPromo() {
    const ligar = !cfg?.ativo;
    if (!window.confirm(ligar ? "Ligar a promo? O formulário passa a aceitar cadastros e a roleta libera os giros." : "Desligar a promo? Ninguém consegue se cadastrar nem girar até você ligar de novo.")) return;
    acao(() => callRpc("promo_set_ativo", { p_ativo: ligar, p_senha: senha }));
  }

  function limpar(apagarCadastros: boolean) {
    const msg = apagarCadastros
      ? "Apagar TUDO da promo? Giros E cadastros somem, o estoque volta ao inicial e os códigos de vale são liberados. Não dá pra desfazer."
      : "Zerar os giros da promo? Os cadastros ficam (e podem girar de novo), o estoque volta ao inicial e os códigos de vale são liberados.";
    if (!window.confirm(msg)) return;
    acao(() => callRpc("promo_reset", { p_apagar_cadastros: apagarCadastros, p_senha: senha }));
  }

  function salvarEstoque(slug: string) {
    const v = parseInt(edit[slug] ?? "", 10);
    if (Number.isNaN(v)) return;
    acao(async () => {
      await callRpc("roleta_set_estoque", { p_slug: slug, p_estoque: v, p_senha: senha });
      setEdit((e) => ({ ...e, [slug]: "" }));
    });
  }

  function exportarCsv() {
    const cab = ["Nome", "WhatsApp", "Cadastro", "Resultado", "Código do vale"];
    const linhas = cadastros.map((c) => [c.nome, formatarCelular(c.telefone), c.criado_em, c.resultado ?? "Não girou", c.codigo ?? ""]);
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    baixar("promo-cadastros.csv", "﻿" + [cab, ...linhas].map((l) => l.map(esc).join(";")).join("\n"), "text/csv;charset=utf-8;");
  }

  async function exportarPdf() {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Promo CarboZé — Cadastros", 14, 16);
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(`${cadastros.length} cadastros · ${giraram} giraram · ${premiados} com prêmio`, 14, 22);
    autoTable(doc, {
      head: [["Nome", "WhatsApp", "Cadastro", "Resultado", "Código"]],
      body: cadastros.map((c) => [c.nome, formatarCelular(c.telefone), c.criado_em, c.resultado ?? "Não girou", c.codigo ?? ""]),
      startY: 27,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [9, 58, 48] },
    });
    doc.save("promo-cadastros.pdf");
  }

  function sair() {
    try {
      sessionStorage.removeItem(CHAVE);
    } catch {
      /* noop */
    }
    setDados(null);
    setSenha("");
  }

  const card = "rounded-2xl border border-white/10 bg-white/[0.04]";
  const titulo = "font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase text-white";

  return (
    <main className="min-h-dvh bg-verde-escuro pb-16 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="font-[family-name:var(--font-archivo)] text-[11px] font-semibold uppercase tracking-[0.18em] text-limao">
              Promoção CarboZé
            </p>
            <h1 className="font-[family-name:var(--font-basement)] text-xl font-extrabold uppercase">Painel da promo</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <a href="/promo" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/15 px-3 py-2 font-semibold text-white/80 hover:border-limao">
              Abrir /promo ↗
            </a>
            <button onClick={() => carregar(senha)} className="rounded-lg border border-white/15 px-3 py-2 font-semibold text-white/80 hover:border-limao">
              Atualizar
            </button>
            <button onClick={sair} className="rounded-lg px-3 py-2 font-semibold text-white/50 hover:text-white">
              Sair
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-5 px-5 pt-6">
        {/* Liga/desliga + período */}
        <section className={`${card} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}>
          <div>
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${cfg?.aberta ? "animate-pulse bg-limao" : "bg-white/30"}`} />
              <p className="font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase">
                {cfg?.aberta ? "Promo no ar" : cfg?.ativo ? "Ligada, fora do período" : "Promo desligada"}
              </p>
            </div>
            <p className="mt-1 font-[family-name:var(--font-archivo)] text-sm text-white/60">
              {cfg?.inicio ? `Início ${dataHora(cfg.inicio)}` : "Ainda não começou"} · termina {dataHora(cfg?.fim)} (
              {faltam(horasRestantes)})
            </p>
          </div>
          <button
            onClick={alternarPromo}
            disabled={ocupado}
            className={`rounded-xl px-6 py-3 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase tracking-wide transition disabled:opacity-50 ${
              cfg?.ativo ? "border-2 border-red-400/60 text-red-200 hover:bg-red-400/10" : "bg-limao text-verde-escuro hover:brightness-105"
            }`}
          >
            {cfg?.ativo ? "Desligar promo" : "Ligar promo"}
          </button>
        </section>

        {/* Números */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Cadastros", String(cadastros.length)],
            ["Giraram", String(giraram)],
            ["Com prêmio", String(premiados)],
            ["Giros por hora", ritmo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })],
          ].map(([r, v]) => (
            <div key={r} className={`${card} p-4`}>
              <p className="font-[family-name:var(--font-archivo)] text-[11px] font-semibold uppercase tracking-wide text-white/50">{r}</p>
              <p className="mt-1 font-[family-name:var(--font-basement)] text-2xl font-extrabold">{v}</p>
            </div>
          ))}
        </section>

        {/* Modo */}
        <section className={`${card} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className={titulo}>Distribuição dos prêmios</p>
              <p className="mt-0.5 font-[family-name:var(--font-archivo)] text-[12px] text-white/50">
                No <b className="text-white/80">Automático</b> a roleta mira em zerar o estoque até o fim da promo. Os outros são ajuste manual.
              </p>
            </div>
            <div className="flex gap-1 rounded-full border border-white/10 bg-white/5 p-1">
              {(
                [
                  ["auto", "Automático"],
                  ["baixo", "Generoso"],
                  ["normal", "Normal"],
                  ["alto", "Econômico"],
                ] as [Modo, string][]
              ).map(([m, rot]) => (
                <button
                  key={m}
                  onClick={() => acao(() => callRpc("roleta_set_modo", { p_modo: m, p_senha: senha }))}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    modo === m ? "bg-limao text-verde-escuro" : "text-white/60 hover:text-white"
                  }`}
                >
                  {rot}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 font-[family-name:var(--font-archivo)] text-[13px] text-white/60">
            Movimento: <b className="text-white">{rotuloFluxo(ritmo)}</b> (~{ritmo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} giros/h na média)
          </p>
        </section>

        {/* Prêmios */}
        <section className={`${card} overflow-x-auto`}>
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-white/50">
              <tr>
                <th className="px-4 py-2.5">Prêmio</th>
                <th className="px-3 py-2.5">Estoque</th>
                <th className="px-3 py-2.5">Saíram (total / hora)</th>
                <th className="px-3 py-2.5">Chance agora</th>
                <th className="px-3 py-2.5">Sobra prevista</th>
                <th className="px-3 py-2.5">Ajustar estoque</th>
              </tr>
            </thead>
            <tbody>
              {premios.map((p) => {
                const real = p.tipo === "premio" || p.tipo === "vale";
                const chance = (chances[p.slug] ?? 0) * 100;
                return (
                  <tr key={p.slug} className="border-t border-white/5">
                    <td className="px-4 py-2.5 font-semibold">{p.nome}</td>
                    <td className="px-3 py-2.5">{p.estoque ?? "–"}</td>
                    <td className="px-3 py-2.5 text-white/70">
                      {p.saidos_total} / {p.saidos_hora}
                    </td>
                    <td className="px-3 py-2.5" style={{ color: chance > 0 ? VERDE : "#7f9c93" }}>
                      {chance.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5">
                      {!real ? (
                        <span className="text-white/30">–</span>
                      ) : (p.estoque ?? 0) <= 0 ? (
                        <span className="text-white/40">esgotado</span>
                      ) : !projPronta ? (
                        <span className="text-white/40">—</span>
                      ) : sobraPrev(p) <= 0 ? (
                        <span className="font-semibold text-limao">zera 👍</span>
                      ) : (
                        <span className="text-amber-300">~{sobraPrev(p)}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {real ? (
                        <div className="flex items-center gap-1">
                          <input
                            value={edit[p.slug] ?? ""}
                            onChange={(e) => setEdit((s) => ({ ...s, [p.slug]: e.target.value.replace(/\D/g, "") }))}
                            placeholder={String(p.estoque ?? 0)}
                            inputMode="numeric"
                            className="w-16 rounded border border-white/15 bg-white/5 px-2 py-1 text-white"
                          />
                          <button onClick={() => salvarEstoque(p.slug)} className="rounded border border-white/15 px-2 py-1 text-xs text-white/70 hover:border-limao">
                            ok
                          </button>
                        </div>
                      ) : (
                        "–"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* Cadastros */}
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
            <p className={titulo}>Cadastros ({cadastros.length})</p>
            <div className="flex flex-wrap gap-2">
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar nome ou telefone"
                className="w-48 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-limao focus:outline-none"
              />
              <button onClick={exportarCsv} disabled={!cadastros.length} className="rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold hover:border-limao disabled:opacity-40">
                Planilha
              </button>
              <button onClick={exportarPdf} disabled={!cadastros.length} className="rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold hover:border-limao disabled:opacity-40">
                PDF
              </button>
            </div>
          </div>
          {filtrados.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-white/50">{cadastros.length ? "Ninguém encontrado." : "Nenhum cadastro ainda."}</p>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto">
              {filtrados.map((c) => {
                const ganhou = c.tipo === "premio" || c.tipo === "vale";
                return (
                  <div key={c.telefone} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold">{c.nome}</p>
                      <p className="text-white/50">
                        <a href={`https://wa.me/${c.telefone}`} target="_blank" rel="noopener noreferrer" className="hover:text-limao">
                          {formatarCelular(c.telefone)}
                        </a>{" "}
                        · {c.criado_em}
                      </p>
                    </div>
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${
                        ganhou ? "bg-limao/15 text-limao" : c.resultado ? "bg-white/5 text-white/50" : "bg-white/5 text-white/35"
                      }`}
                    >
                      {c.resultado ?? "Não girou"}
                      {c.codigo ? ` · ${c.codigo}` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Testes */}
        <section className="rounded-2xl border border-red-400/25 p-5">
          <p className={titulo}>Limpar testes</p>
          <p className="mt-1 font-[family-name:var(--font-archivo)] text-[13px] text-white/55">
            Use antes de divulgar. Só mexe na promo: o histórico da Parada Certa não é apagado.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => limpar(false)} disabled={ocupado} className="rounded-lg border border-red-400/40 px-3 py-2 text-sm font-semibold text-red-200 hover:border-red-400 disabled:opacity-40">
              Zerar giros (mantém cadastros)
            </button>
            <button onClick={() => limpar(true)} disabled={ocupado} className="rounded-lg bg-red-500/15 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-40">
              Apagar giros e cadastros
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
