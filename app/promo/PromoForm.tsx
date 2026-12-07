"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Roda } from "@/components/promo/Roda";
import { mascararCelular, normalizarCelular, normalizarNome } from "@/lib/telefoneBR";
import { PROMO_CHAVE_TOKEN } from "@/lib/promo";

const ERROS: Record<string, string> = {
  nome: "Digite o seu nome (sem números).",
  telefone: "Confira o WhatsApp: DDD + celular com 9 dígitos, ex.: (84) 99999-9999.",
  fechada: "A promoção ainda não está aberta. Volte em breve!",
  encerrada: "A promoção foi encerrada. Obrigado pelo interesse!",
};

export default function PromoForm() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [tel, setTel] = useState("");
  const [tocado, setTocado] = useState({ nome: false, tel: false });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const nomeOk = normalizarNome(nome) !== null;
  const telOk = normalizarCelular(tel) !== null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTocado({ nome: true, tel: true });
    if (!nomeOk || !telOk) return;
    setEnviando(true);
    setErro("");
    try {
      const r = await fetch("/api/promo/cadastrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, telefone: tel }),
      });
      const j = (await r.json()) as { ok: boolean; token?: string; erro?: string };
      if (!j.ok || !j.token) {
        setErro(ERROS[j.erro ?? ""] ?? "Não foi possível agora. Tente de novo em instantes.");
        setEnviando(false);
        return;
      }
      try {
        localStorage.setItem(PROMO_CHAVE_TOKEN, j.token);
      } catch {
        /* sem storage: o token segue na URL */
      }
      router.push(`/promo-roleta?t=${j.token}`);
    } catch {
      setErro("Não foi possível agora. Confira sua internet e tente de novo.");
      setEnviando(false);
    }
  }

  const campo =
    "mt-1.5 w-full rounded-xl border bg-white px-4 py-3.5 text-[16px] text-verde-escuro placeholder-zinc-400 transition focus:outline-none focus:ring-2";

  return (
    <main className="relative min-h-dvh overflow-hidden bg-verde-escuro">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-limao/[0.10] blur-[140px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex max-w-md flex-col items-center px-5 pb-12 pt-24">
        <span className="rounded-full border border-limao/30 bg-limao/10 px-3.5 py-1.5 font-[family-name:var(--font-archivo)] text-[11px] font-semibold uppercase tracking-[0.18em] text-limao">
          Promoção CarboZé
        </span>
        <h1 className="mt-4 text-center font-[family-name:var(--font-basement)] text-[34px] font-extrabold uppercase leading-[0.95] text-white sm:text-5xl">
          Gire a roleta e <span className="text-limao">ganhe prêmios</span>
        </h1>
        <p className="mt-3 max-w-sm text-center font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/75">
          Cadastre seu nome e WhatsApp e gire na hora. É grátis e leva 10 segundos.
        </p>

        <div className="pointer-events-none mt-6 w-[min(64vw,260px)] select-none" aria-hidden="true">
          <Roda rotation={-15} />
        </div>

        <form
          onSubmit={enviar}
          noValidate
          className="relative -mt-10 w-full rounded-3xl bg-white p-6 shadow-[0_30px_60px_-25px_rgba(0,0,0,0.55)] sm:p-7"
        >
          <label htmlFor="nome" className="font-[family-name:var(--font-archivo)] text-sm font-semibold text-verde-escuro">
            Seu nome
          </label>
          <input
            id="nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onBlur={() => setTocado((t) => ({ ...t, nome: true }))}
            autoComplete="name"
            placeholder="Como você se chama?"
            maxLength={80}
            aria-invalid={tocado.nome && !nomeOk}
            className={`${campo} ${
              tocado.nome && !nomeOk ? "border-red-400 focus:ring-red-200" : "border-zinc-200 focus:border-verde-escuro focus:ring-verde-escuro/10"
            }`}
          />
          {tocado.nome && !nomeOk && <p className="mt-1.5 text-[13px] text-red-600">{ERROS.nome}</p>}

          <label htmlFor="tel" className="mt-4 block font-[family-name:var(--font-archivo)] text-sm font-semibold text-verde-escuro">
            Seu WhatsApp
          </label>
          <input
            id="tel"
            value={tel}
            onChange={(e) => setTel(mascararCelular(e.target.value))}
            onBlur={() => setTocado((t) => ({ ...t, tel: true }))}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="(84) 99999-9999"
            aria-invalid={tocado.tel && !telOk}
            className={`${campo} ${
              tocado.tel && !telOk ? "border-red-400 focus:ring-red-200" : "border-zinc-200 focus:border-verde-escuro focus:ring-verde-escuro/10"
            }`}
          />
          {tocado.tel && !telOk && <p className="mt-1.5 text-[13px] text-red-600">{ERROS.telefone}</p>}

          {erro && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{erro}</p>}

          <button
            type="submit"
            disabled={enviando}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-limao px-6 py-4 font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase tracking-wide text-verde-escuro shadow-lg shadow-limao/20 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
          >
            {enviando ? "Um instante…" : "Girar a roleta"}
            {!enviando && (
              <svg viewBox="0 0 16 16" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            )}
          </button>

          <p className="mt-4 text-center font-[family-name:var(--font-archivo)] text-xs leading-relaxed text-zinc-500">
            1 giro por número de WhatsApp. Ao continuar, você concorda em ser contatado pela CarboZé no WhatsApp
            sobre esta promoção.
          </p>
        </form>
      </div>
    </main>
  );
}
