"use client";

// Roda da roleta (SVG) e confete da vitória. Usado em /promo-roleta.
// Para trocar os prêmios: SLICES (ordem das 12 fatias), LABEL (texto em cada
// fatia) e FAM (cor de cada prêmio) — os slugs são os de roleta_premios.

const VERDE = "#02A81E";

// 12 fatias (ordem do documento). Alguns prêmios ocupam mais de uma fatia.
export const SLICES = [
  "bag", "nada", "vale", "sache", "tente", "carboze100",
  "nada", "bone", "vale", "guardasol", "nada", "sache",
];
export const LABEL: Record<string, string> = {
  bag: "STAND-UP",
  nada: "NÃO FOI",
  vale: "VALE 5L",
  sache: "SACHÊ",
  tente: "GIRE +1",
  carboze100: "CARBOZÉ",
  bone: "BONÉ",
  guardasol: "GUARDA-SOL",
};

// Famílias de cor: [centro, borda, texto]
const PALETA: Record<string, [string, string, string]> = {
  verde: ["#43e07a", "#0c8f39", "#06331a"],
  azul: ["#6476ba", "#2f3b66", "#eef2ff"],
  navy: ["#45568f", "#1b2444", "#e3e9ff"],
  ouro: ["#ffe08a", "#c6861c", "#4a2e05"],
  tente: ["#8a98d4", "#49558f", "#ffffff"],
  nada: ["#2b3558", "#141a30", "#9aa4c8"],
};
const FAM: Record<string, keyof typeof PALETA> = {
  bag: "verde",
  guardasol: "verde",
  bone: "verde",
  carboze100: "azul",
  sache: "navy",
  vale: "ouro",
  tente: "tente",
  nada: "nada",
};

/* ─── Roda (SVG premium) ─────────────────────────────────────── */
export function Roda({ rotation }: { rotation: number }) {
  const cx = 230;
  const cy = 230;
  const R = 210;
  const fams = Object.keys(PALETA) as (keyof typeof PALETA)[];

  const fatias = SLICES.map((slug, i) => {
    const start = i * 30;
    const end = (i + 1) * 30;
    const mid = start + 15;
    const a0 = ((start - 90) * Math.PI) / 180;
    const a1 = ((end - 90) * Math.PI) / 180;
    const x0 = cx + R * Math.cos(a0);
    const y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1);
    const y1 = cy + R * Math.sin(a1);
    const d = `M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;
    const phi = ((mid - 90) * Math.PI) / 180;
    const rc = R * 0.62;
    const tx = cx + rc * Math.cos(phi);
    const ty = cy + rc * Math.sin(phi);
    const rot = mid > 180 ? mid + 90 : mid - 90;
    const fam = FAM[slug];
    return { slug, d, tx, ty, rot, fam, key: i, txt: PALETA[fam][2] };
  });

  // studs no aro (12 nas divisas)
  const studs = Array.from({ length: 12 }, (_, i) => {
    const ang = ((i * 30 - 90) * Math.PI) / 180;
    return { x: cx + (R + 11) * Math.cos(ang), y: cy + (R + 11) * Math.sin(ang), key: i };
  });

  return (
    <svg viewBox="-12 -16 484 484" className="h-full w-full" style={{ filter: "drop-shadow(0 18px 40px rgba(0,0,0,.55))" }}>
      <defs>
        {fams.map((f) => (
          <radialGradient key={f} id={`g-${f}`} cx="50%" cy="38%" r="75%">
            <stop offset="0%" stopColor={PALETA[f][0]} />
            <stop offset="100%" stopColor={PALETA[f][1]} />
          </radialGradient>
        ))}
        <linearGradient id="aro" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="45%" stopColor="#d89a28" />
          <stop offset="100%" stopColor="#8c5e12" />
        </linearGradient>
        <radialGradient id="hub" cx="50%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#1c2440" />
          <stop offset="100%" stopColor="#090d18" />
        </radialGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* aro externo */}
      <circle cx={cx} cy={cy} r={R + 16} fill="#0b0f1c" />
      <circle cx={cx} cy={cy} r={R + 9} fill="none" stroke="url(#aro)" strokeWidth="9" />
      <circle cx={cx} cy={cy} r={R + 3.5} fill="none" stroke="#0b0f1c" strokeWidth="2" />

      {/* fatias (giram) */}
      <g
        style={{
          transform: `rotate(${rotation}deg)`,
          transformOrigin: "230px 230px",
          transition: "transform 5.6s cubic-bezier(0.12, 0.74, 0.07, 1)",
        }}
      >
        {fatias.map((s) => (
          <g key={s.key}>
            <path d={s.d} fill={`url(#g-${s.fam})`} stroke="rgba(255,225,150,.5)" strokeWidth="1.5" />
            <text
              x={s.tx}
              y={s.ty}
              fill={s.txt}
              fontSize="14"
              fontWeight="800"
              letterSpacing="0.4"
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${s.rot} ${s.tx} ${s.ty})`}
              style={{ textShadow: "0 1px 2px rgba(0,0,0,.35)" }}
            >
              {LABEL[s.slug]}
            </text>
          </g>
        ))}
      </g>

      {/* studs dourados */}
      {studs.map((p) => (
        <circle key={p.key} cx={p.x} cy={p.y} r="3.4" fill="#ffe08a" filter="url(#glow)" />
      ))}

      {/* hub central */}
      <circle cx={cx} cy={cy} r="44" fill="url(#hub)" stroke="url(#aro)" strokeWidth="4" />
      <circle cx={cx} cy={cy} r="30" fill="none" stroke={VERDE} strokeWidth="2.5" opacity="0.9" />
      <circle cx={cx} cy={cy} r="9" fill={VERDE} filter="url(#glow)" />

      {/* ponteiro premium no topo */}
      <g style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,.5))" }}>
        <path d={`M${cx},44 L${cx - 20},-4 L${cx + 20},-4 Z`} fill="url(#aro)" stroke="#7a5310" strokeWidth="1.5" />
        <circle cx={cx} cy={6} r="5" fill="#fff6dc" />
      </g>
    </svg>
  );
}

/* ─── Confete ────────────────────────────────────────────────── */
export function Confete() {
  const cores = ["#02A81E", "#43e07a", "#ffe08a", "#c6861c", "#6476ba", "#ffffff"];
  const pecas = Array.from({ length: 70 }, (_, i) => {
    const left = Math.random() * 100;
    const delay = Math.random() * 0.5;
    const dur = 2.6 + Math.random() * 2;
    const size = 6 + Math.random() * 9;
    const cor = cores[Math.floor(Math.random() * cores.length)];
    const rot = Math.random() * 360;
    return { i, left, delay, dur, size, cor, rot };
  });
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pecas.map((p) => (
        <span
          key={p.i}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            top: "-6%",
            width: p.size,
            height: p.size * 0.45,
            background: p.cor,
            borderRadius: 2,
            transform: `rotate(${p.rot}deg)`,
            animation: `cz-fall ${p.dur}s cubic-bezier(.3,.1,.5,1) ${p.delay}s forwards`,
          }}
        />
      ))}
      <style>{`@keyframes cz-fall{to{transform:translateY(112vh) rotate(760deg);opacity:.85}}`}</style>
    </div>
  );
}

/**
 * Rotação final para a roda parar com uma fatia de `slug` sob o ponteiro,
 * depois de 6 voltas a partir da rotação `atual`.
 */
export function rotacaoPara(slug: string, atual: number) {
  const idxs = SLICES.map((s, i) => (s === slug ? i : -1)).filter((i) => i >= 0);
  const i = idxs.length ? idxs[Math.floor(Math.random() * idxs.length)] : 1;
  const centro = i * 30 + 15;
  const base = atual - (atual % 360);
  return base + 360 * 6 + ((360 - centro) % 360);
}

/** Duração da animação do giro (bate com o `transition` da roda). */
export const DURACAO_GIRO_MS = 5600;
