"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { callRpc } from "@/lib/supabase";
import { CAMPANHA_TV, QR_CODIGOS } from "@/lib/constants";

// Mesma senha (e mesma sessão) do painel da roleta/promo.
const CHAVE = "roleta_admin_senha";

type Codigo = { codigo: string; total: number; hoje: number; ultima: string };
type Hora = { codigo: string; dia: string; hora: number; leituras: number };
type Painel = { ok: boolean; agora?: string; codigos?: Codigo[]; por_hora?: Hora[] };

const nomeDia = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d, 12));
  return dt.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });
};

export default function QrAdminClient() {
  const [senha, setSenha] = useState("");
  const [dados, setDados] = useState<Painel | null>(null);
  const [erro, setErro] = useState("");
  const [codigo, setCodigo] = useState("tv");
  const [dia, setDia] = useState<string | null>(null);

  const carregar = useCallback(async (s: string) => {
    const r = await callRpc<Painel>("qr_admin", { p_senha: s });
    if (!r?.ok) return false;
    setDados(r);
    return true;
  }, []);

  const entrar = useCallback(
    async (s: string) => {
      setErro("");
      try {
        if (await carregar(s)) {
          try {
            sessionStorage.setItem(CHAVE, s);
          } catch {}
        } else setErro("Senha incorreta.");
      } catch {
        setErro("Não foi possível entrar. Confira se o SQL do QR (supabase/qr.sql) já foi rodado.");
      }
    },
    [carregar],
  );

  useEffect(() => {
    let s = "";
    try {
      s = sessionStorage.getItem(CHAVE) ?? "";
    } catch {}
    if (s) {
      setSenha(s);
      entrar(s);
    }
  }, [entrar]);

  // Ao vivo: atualiza a cada 30 s com a aba aberta.
  useEffect(() => {
    if (!dados) return;
    const id = setInterval(() => {
      if (!document.hidden) carregar(senha).catch(() => {});
    }, 30000);
    return () => clearInterval(id);
  }, [dados, senha, carregar]);

  const horas = useMemo(() => (dados?.por_hora ?? []).filter((h) => h.codigo === codigo), [dados, codigo]);
  const dias = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of horas) m.set(h.dia, (m.get(h.dia) ?? 0) + h.leituras);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [horas]);
  const diaAtivo = dia && dias.some(([d]) => d === dia) ? dia : dias[0]?.[0] ?? null;
  const porHora = useMemo(() => {
    const v = Array.from({ length: 24 }, () => 0);
    for (const h of horas) if (h.dia === diaAtivo) v[h.hora] = h.leituras;
    return v;
  }, [horas, diaAtivo]);
  const maxHora = Math.max(1, ...porHora);
  const maxDia = Math.max(1, ...dias.map(([, n]) => n));

  if (!dados) {
    const onLogin = (e: FormEvent) => {
      e.preventDefault();
      if (senha.trim()) entrar(senha.trim());
    };
    return (
      <main className="flex min-h-dvh items-center justify-center bg-verde-escuro p-5 text-white">
        <form onSubmit={onLogin} className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.05] p-7">
          <p className="font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] text-limao">
            Painel
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-basement)] text-2xl font-extrabold uppercase">QR codes</h1>
          <label className="mt-6 block font-[family-name:var(--font-archivo)] text-sm text-white/70">
            Senha do admin
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-limao"
              autoFocus
            />
          </label>
          {erro && <p className="mt-3 text-sm text-red-300">{erro}</p>}
          <button type="submit" className="mt-5 w-full rounded-xl bg-limao px-4 py-3 font-bold text-verde-escuro">
            Entrar
          </button>
        </form>
      </main>
    );
  }

  const resumo = dados.codigos?.find((c) => c.codigo === codigo);
  const codigosLista = [...new Set([...Object.keys(QR_CODIGOS), ...(dados.codigos ?? []).map((c) => c.codigo)])];

  return (
    <main className="min-h-dvh bg-verde-escuro pb-16 text-white font-[family-name:var(--font-archivo)]">
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-limao">Painel · atualizado {dados.agora}</p>
        <h1 className="mt-1 font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase">Leituras de QR</h1>

        {codigosLista.length > 1 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {codigosLista.map((c) => (
              <button
                key={c}
                onClick={() => setCodigo(c)}
                className={`rounded-full px-4 py-1.5 text-sm ${c === codigo ? "bg-limao text-verde-escuro" : "bg-white/10"}`}
              >
                {QR_CODIGOS[c]?.nome ?? c}
              </button>
            ))}
          </div>
        )}

        <section className="mt-6 grid grid-cols-3 gap-3">
          {[
            ["Hoje", resumo?.hoje ?? 0],
            ["Total", resumo?.total ?? 0],
            ["Última leitura", resumo?.ultima ?? "—"],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
              <p className="text-xs text-white/60">{rotulo}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{valor}</p>
            </div>
          ))}
        </section>
        <p className="mt-2 text-xs text-white/50">
          {QR_CODIGOS[codigo]?.nome ?? codigo} · link do QR: carboze.com.br/q/{codigo}
        </p>

        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/70">
            Por hora {diaAtivo ? `· ${nomeDia(diaAtivo)}` : ""}
          </h2>
          <p className="mt-1 text-xs text-white/50">Compare com os horários em que o comercial passou.</p>
          <div className="mt-3 flex h-40 items-end gap-[3px] rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            {porHora.map((n, h) => (
              <div key={h} className="flex h-full flex-1 flex-col items-center justify-end">
                {n > 0 && <span className="mb-0.5 text-[10px] tabular-nums text-white/80">{n}</span>}
                <div className="w-full rounded-t bg-limao" style={{ height: `${(n / maxHora) * 100}%`, minHeight: n ? 3 : 0 }} />
                <span className="mt-1 text-[9px] tabular-nums text-white/40">{h}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/70">Por dia · últimos 30 dias</h2>
          {dias.length === 0 ? (
            <p className="mt-3 text-sm text-white/60">Nenhuma leitura ainda.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]">
              {dias.map(([d, n]) => (
                <li key={d}>
                  <button
                    onClick={() => setDia(d)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${d === diaAtivo ? "bg-white/[0.06]" : ""}`}
                  >
                    <span className="w-24 shrink-0 capitalize">{nomeDia(d)}</span>
                    <span className="h-2 flex-1 rounded-full bg-white/10">
                      <span className="block h-2 rounded-full bg-limao" style={{ width: `${(n / maxDia) * 100}%` }} />
                    </span>
                    <span className="w-10 text-right font-semibold tabular-nums">{n}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {codigo === "tv" && (
          <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/75">
            <p className="font-semibold text-white">E as vendas?</p>
            <p className="mt-1">
              Os pedidos que vieram do comercial chegam na Payt com <b>utm_campaign = {CAMPANHA_TV}</b> (vale para quem
              leu o QR e para quem digitou carboze.com.br/tv). Filtre por essa campanha no relatório de vendas.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
