"use client";

import { useEffect, useState } from "react";
import { UPSELL } from "@/lib/constants";
import {
  lerProduto,
  limparFunil,
  marcarUpsellResolvido,
  upsellJaResolvido,
  type ProdutoFunil,
} from "@/lib/funnelState";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function fireConfetti() {
  if (prefersReducedMotion()) return;
  import("canvas-confetti")
    .then(({ default: confetti }) => {
      const colors = ["#a9da00", "#83ce0d", "#ffffff"];
      confetti({ particleCount: 100, spread: 85, origin: { y: 0.3 }, colors, zIndex: 9999 });
      setTimeout(() => {
        confetti({ particleCount: 55, angle: 60, spread: 70, origin: { x: 0, y: 0.55 }, colors, zIndex: 9999 });
        confetti({ particleCount: 55, angle: 120, spread: 70, origin: { x: 1, y: 0.55 }, colors, zIndex: 9999 });
      }, 180);
    })
    .catch(() => {});
}

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

// Comprar e recusar: o mesmo tamanho e o mesmo destaque.
const BOTAO =
  "flex w-full items-center justify-center rounded-2xl px-5 py-4 text-center " +
  "font-[family-name:var(--font-basement)] font-extrabold uppercase text-base leading-tight " +
  "transition-all active:scale-[0.98]";

export default function UpsellClient() {
  const [left, setLeft] = useState(UPSELL.urgencyMinutes * 60);
  const [saindo, setSaindo] = useState(true); // pessimista até liberar
  const [produto, setProduto] = useState<ProdutoFunil | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);

    // `?reset=1` zera o funil e recarrega limpo. Só para teste: refazer o
    // percurso no mesmo navegador exigiria abrir o DevTools a cada rodada.
    if (query.get("reset") === "1") {
      limparFunil();
      window.location.replace("/upsell");
      return;
    }

    // A oferta é de uma vez só: aceitou ou recusou, não volta.
    // Cobre também o snippet, que dispara de novo no pedido do próprio upsell.
    function barrarSeResolvido() {
      if (!upsellJaResolvido()) return false;
      setSaindo(true);
      window.location.replace(UPSELL.declineHref);
      return true;
    }

    if (barrarSeResolvido()) return;

    // `?p=` permite que o snippet informe o produto; senão usa o clique gravado.
    const daUrl = query.get("p");
    setProduto(daUrl === "sache" || daUrl === "pack" ? daUrl : lerProduto());
    setSaindo(false);
    fireConfetti();

    // Voltar do /obrigado restaura esta página do bfcache — sem re-render e
    // sem re-executar este efeito. Sem checar de novo aqui, quem recusou vê a
    // oferta outra vez só apertando "voltar".
    function aoRestaurar(e: PageTransitionEvent) {
      if (e.persisted) barrarSeResolvido();
    }
    window.addEventListener("pageshow", aoRestaurar);
    return () => window.removeEventListener("pageshow", aoRestaurar);
  }, []);

  useEffect(() => {
    if (left <= 0) return;
    const t = setInterval(() => setLeft((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [left]);

  // Casa a oferta com o que foi comprado. Sem produto identificado, mostra as
  // duas — melhor oferecer demais que travar a venda.
  const produtos =
    produto === "sache"
      ? [UPSELL.produtos.moto]
      : produto === "pack"
        ? [UPSELL.produtos.carro]
        : [UPSELL.produtos.moto, UPSELL.produtos.carro];

  // Evita o flash do card antes do redirect de quem já resolveu
  if (saindo) return null;

  return (
    <>
      {/* Cada kit com o botão dizendo o que faz: comprar, e por quanto. */}
      <div className="w-full flex flex-col gap-4">
        {produtos.map((p) => (
          <div key={p.titulo} className="rounded-2xl border border-white/15 bg-white/[0.05] p-4 text-left">
            <p className="font-[family-name:var(--font-basement)] font-extrabold uppercase text-white text-base leading-tight">
              {p.titulo}
            </p>
            <p className="mt-0.5 font-[family-name:var(--font-archivo)] text-white/70 text-sm">
              {p.quantidade} · {p.subtitulo}
            </p>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="font-[family-name:var(--font-archivo)] text-white/55 text-sm line-through">{p.de}</span>
              <span className="font-[family-name:var(--font-basement)] font-extrabold text-limao text-2xl leading-none">
                {p.por}
              </span>
            </p>
            <a href={p.href} onClick={marcarUpsellResolvido} className={`${BOTAO} mt-4 bg-limao text-verde-escuro hover:brightness-110`}>
              Comprar {p.nome} por {p.por}
            </a>
          </div>
        ))}
      </div>

      <p className="mt-4 w-full rounded-xl bg-white/[0.06] px-4 py-3 text-left font-[family-name:var(--font-archivo)] text-white text-[15px] leading-snug">
        Esta é uma nova compra, separada do seu pedido. Você revisa e paga na próxima tela.
      </p>

      <p className="mt-5 font-[family-name:var(--font-archivo)] text-white/70 text-xs text-center">
        Frete grátis · desconto já aplicado no preço ·{" "}
        <span className="text-limao font-bold tabular-nums">{fmt(left)}</span>
      </p>

      {/* Recusar com o mesmo tamanho e destaque do comprar. O recuo iguala a
          largura à do botão de comprar, que fica dentro do card (borda + p-4).
          Recusar também queima a oferta: de /obrigado não há volta para cá. */}
      <div className="mt-4 w-full border border-transparent px-4">
        <a href={UPSELL.declineHref} onClick={marcarUpsellResolvido} className={`${BOTAO} bg-white text-verde-escuro hover:brightness-95`}>
          Não quero agora, desistir do meu desconto
        </a>
      </div>
    </>
  );
}
