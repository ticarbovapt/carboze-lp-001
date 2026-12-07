"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { callRpc } from "@/lib/supabase";
import { formatarCelular } from "@/lib/telefoneBR";
import { Roda, Confete, rotacaoPara, DURACAO_GIRO_MS } from "@/components/promo/Roda";
import { PROMO_CHAVE_TOKEN as CHAVE_TOKEN } from "@/lib/promo";

type Resultado = { slug: string; premio: string; tipo: string; codigo: string | null };
type Status = {
  ok: boolean;
  erro?: string;
  nome?: string;
  telefone?: string;
  aberta?: boolean;
  estado?: "pode_girar" | "extra" | "concluido";
  resultado?: Resultado | null;
};
type Giro = { ok: boolean; erro?: string; slug?: string; tipo?: string; premio?: string; codigo?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1).toLocaleLowerCase("pt-BR");
}

/** Texto do que acontece depois, conforme o tipo do prêmio. */
function proximoPasso(tipo: string, telefone: string) {
  const zap = formatarCelular(telefone);
  if (tipo === "vale") return `O voucher com o seu código já foi enviado no WhatsApp ${zap}.`;
  if (tipo === "premio") return `Nossa equipe vai te chamar no WhatsApp ${zap} para combinar a entrega.`;
  return "Obrigado por participar! Conheça o CarboZé e economize combustível em todo abastecimento.";
}

export default function PromoRoletaClient() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [rotation, setRotation] = useState(0);
  const [girando, setGirando] = useState(false);
  const [overlay, setOverlay] = useState<Resultado | null>(null);
  const [erro, setErro] = useState("");
  const rotacaoRef = useRef(0);

  const carregar = useCallback(
    async (t: string) => {
      try {
        const s = await callRpc<Status>("promo_status", { p_token: t });
        if (!s?.ok) {
          try {
            localStorage.removeItem(CHAVE_TOKEN);
          } catch {
            /* noop */
          }
          router.replace("/promo");
          return;
        }
        setStatus(s);
      } catch {
        setErro("Não foi possível carregar agora. Confira sua internet e atualize a página.");
      }
    },
    [router],
  );

  // Token: do link (?t=) ou do que ficou salvo no aparelho.
  useEffect(() => {
    let t = new URLSearchParams(window.location.search).get("t") ?? "";
    if (!UUID.test(t)) {
      try {
        t = localStorage.getItem(CHAVE_TOKEN) ?? "";
      } catch {
        t = "";
      }
    }
    if (!UUID.test(t)) {
      router.replace("/promo");
      return;
    }
    try {
      localStorage.setItem(CHAVE_TOKEN, t);
    } catch {
      /* noop */
    }
    setToken(t);
    carregar(t);
  }, [carregar, router]);

  async function girar() {
    if (girando || !token) return;
    setErro("");
    setGirando(true);
    try {
      const r = await fetch("/api/promo/girar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const g = (await r.json()) as Giro;
      if (!g.ok || !g.slug) {
        setGirando(false);
        if (g.erro === "ja_girou") return carregar(token);
        setErro(
          g.erro === "encerrada"
            ? "A promoção foi encerrada."
            : g.erro === "fechada"
              ? "A promoção não está aberta agora."
              : "Não foi possível girar. Tente de novo.",
        );
        return;
      }
      const alvo = rotacaoPara(g.slug, rotacaoRef.current);
      rotacaoRef.current = alvo;
      setRotation(alvo);
      const res: Resultado = { slug: g.slug, premio: g.premio ?? "", tipo: g.tipo ?? "nada", codigo: g.codigo ?? null };
      window.setTimeout(() => {
        setGirando(false);
        setOverlay(res);
        setStatus((s) =>
          s ? { ...s, estado: res.tipo === "tente" ? "extra" : "concluido", resultado: res } : s,
        );
      }, DURACAO_GIRO_MS + 200);
    } catch {
      setGirando(false);
      setErro("Não foi possível girar. Confira sua internet e tente de novo.");
    }
  }

  function girarDeNovo() {
    setOverlay(null);
    girar();
  }

  /* ─── Telas ──────────────────────────────────────────────── */
  if (!status) {
    return (
      <Fundo>
        {erro ? (
          <p className="mt-10 text-center font-[family-name:var(--font-archivo)] text-white/80">{erro}</p>
        ) : (
          <div className="mt-24 h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-limao" aria-label="Carregando" />
        )}
      </Fundo>
    );
  }

  const pn = primeiroNome(status.nome ?? "");
  const telefone = status.telefone ?? "";

  if (status.estado === "concluido" && status.resultado && !overlay) {
    const r = status.resultado;
    const ganhou = r.tipo === "premio" || r.tipo === "vale";
    return (
      <Fundo>
        <div className="mt-6 w-full rounded-3xl border border-white/10 bg-white/[0.06] p-7 text-center">
          <p className="font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] text-limao">
            Você já girou, {pn}
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase leading-tight text-white">
            {ganhou ? r.premio : "Não foi dessa vez"}
          </h1>
          <p className="mx-auto mt-3 max-w-sm font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/75">
            {proximoPasso(r.tipo, telefone)}
          </p>
          <a
            href="/"
            className="mt-6 inline-flex rounded-2xl bg-limao px-7 py-3.5 font-[family-name:var(--font-basement)] text-sm font-extrabold uppercase tracking-wide text-verde-escuro transition hover:brightness-105"
          >
            Conhecer o CarboZé
          </a>
        </div>
      </Fundo>
    );
  }

  const podeGirar = (status.estado === "pode_girar" || status.estado === "extra") && status.aberta && !girando;

  return (
    <Fundo>
      <p className="font-[family-name:var(--font-archivo)] text-xs font-semibold uppercase tracking-[0.18em] text-limao">
        {status.estado === "extra" ? "Você ganhou mais um giro" : "Promoção CarboZé"}
      </p>
      <h1 className="mt-2 text-center font-[family-name:var(--font-basement)] text-[32px] font-extrabold uppercase leading-[0.95] text-white sm:text-5xl">
        Boa sorte, <span className="text-limao">{pn}!</span>
      </h1>
      <p className="mt-2 text-center font-[family-name:var(--font-archivo)] text-[15px] text-white/70">
        {status.aberta ? "Toque em girar e veja o que você ganha." : "A promoção não está aberta agora."}
      </p>

      <div className="relative mt-6 aspect-square w-[min(88vw,460px)]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(169,218,0,.22), transparent 65%)" }}
          aria-hidden="true"
        />
        <Roda rotation={rotation} />
      </div>

      <button
        onClick={girar}
        disabled={!podeGirar}
        className={`mt-6 w-full max-w-xs rounded-2xl bg-limao px-10 py-5 font-[family-name:var(--font-basement)] text-xl font-extrabold uppercase tracking-[0.15em] text-verde-escuro shadow-xl shadow-limao/25 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
          podeGirar ? "cz-pulse" : ""
        }`}
      >
        {girando ? "Girando…" : status.estado === "extra" ? "Girar de novo" : "Girar"}
      </button>
      {erro && <p className="mt-4 text-center text-sm font-medium text-red-300">{erro}</p>}
      <style>{`@keyframes cz-pulse-kf{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}.cz-pulse{animation:cz-pulse-kf 1.8s ease-in-out infinite}`}</style>

      {overlay && (
        <ResultadoOverlay
          resultado={overlay}
          nome={pn}
          telefone={telefone}
          onFechar={() => setOverlay(null)}
          onGirarDeNovo={girarDeNovo}
        />
      )}
    </Fundo>
  );
}

function Fundo({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-verde-escuro">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-limao/[0.09] blur-[140px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto flex max-w-xl flex-col items-center px-5 pb-12 pt-24">{children}</div>
    </main>
  );
}

function ResultadoOverlay({
  resultado,
  nome,
  telefone,
  onFechar,
  onGirarDeNovo,
}: {
  resultado: Resultado;
  nome: string;
  telefone: string;
  onFechar: () => void;
  onGirarDeNovo: () => void;
}) {
  const { tipo, premio } = resultado;
  const ganhou = tipo === "premio" || tipo === "vale";
  const fundo = ganhou
    ? "radial-gradient(900px 520px at 50% 0%, #2f9e3a 0%, #0b5e34 55%, #062a21 100%)"
    : tipo === "tente"
      ? "radial-gradient(900px 520px at 50% 0%, #4a5a9e 0%, #2f3b66 60%, #1a2140 100%)"
      : "radial-gradient(900px 520px at 50% 0%, #145a47 0%, #093a30 60%, #05221c 100%)";

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden p-6 text-center text-white"
      style={{ background: fundo }}
      role="dialog"
      aria-modal="true"
    >
      {ganhou && <Confete />}
      <div className="relative max-w-lg" style={{ animation: "cz-pop .45s cubic-bezier(.2,1.3,.4,1) both" }}>
        {ganhou ? (
          <>
            <p className="font-[family-name:var(--font-archivo)] text-base uppercase tracking-[0.25em] text-limao">
              Parabéns, {nome}!
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-basement)] text-5xl font-extrabold uppercase leading-[0.95] drop-shadow-lg sm:text-6xl">
              {premio}
            </h2>
          </>
        ) : (
          <h2 className="font-[family-name:var(--font-basement)] text-5xl font-extrabold uppercase leading-[0.95] drop-shadow-lg sm:text-6xl">
            {tipo === "tente" ? "Gire de novo!" : "Não foi dessa vez!"}
          </h2>
        )}
        <p className="mx-auto mt-5 max-w-md font-[family-name:var(--font-archivo)] text-lg leading-relaxed text-white/85">
          {tipo === "tente" ? "Você ganhou mais um giro. Boa sorte!" : proximoPasso(tipo, telefone)}
        </p>
      </div>

      <div className="relative mt-10 flex w-full max-w-xs flex-col gap-3">
        {tipo === "tente" ? (
          <button
            onClick={onGirarDeNovo}
            className="rounded-2xl bg-limao px-8 py-4 font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase tracking-wide text-verde-escuro shadow-lg transition active:scale-95"
          >
            Girar de novo
          </button>
        ) : (
          <>
            {tipo === "nada" && (
              <a
                href="/"
                className="rounded-2xl bg-limao px-8 py-4 font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase tracking-wide text-verde-escuro shadow-lg transition active:scale-95"
              >
                Conhecer o CarboZé
              </a>
            )}
            <button
              onClick={onFechar}
              className={
                tipo === "nada"
                  ? "rounded-2xl border border-white/30 px-8 py-3.5 font-semibold text-white transition hover:bg-white/10"
                  : "rounded-2xl bg-white px-8 py-4 font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase tracking-wide text-verde-escuro shadow-lg transition active:scale-95"
              }
            >
              Fechar
            </button>
          </>
        )}
      </div>
      <style>{`@keyframes cz-pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}`}</style>
    </div>
  );
}
