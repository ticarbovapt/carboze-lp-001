"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Roleta from "./Roleta";
import ResultadoPopup from "./ResultadoPopup";
import { PAYT_ONECLICK, ROLETA, type KitRoleta } from "@/lib/constants";
import { ofertaPosCompra } from "@/lib/ofertaPosCompra";
import { lerProduto, limparFunil, type ProdutoFunil } from "@/lib/funnelState";
import { track } from "@/lib/metaPixel";
import {
  definirMudo,
  estaMudo,
  iniciarAudio,
  lerPreferenciaMudo,
  tique,
  tocarDerrota,
  tocarGiro,
  tocarVitoria,
} from "@/lib/roletaAudio";

const PREMIOS = ROLETA.premios;
const PASSO = 360 / PREMIOS.length;
/** Um pino a cada tantos graus. Define o ritmo do clique. */
const PASSO_PINO = 360 / ROLETA.pinos;

/**
 * Resposta de /api/roleta. O cliente não decide prêmio nenhum: ele pergunta o
 * que saiu e anima a roda até o gomo correspondente.
 */
type Resultado = {
  premio: string | null;
  codigo: string | null;
  podeGirar: boolean;
  giros: number;
};

/**
 * Percurso guardado no navegador.
 *
 * Existe porque a página roda DENTRO DE UM IFRAME na página da Payt, e ali o
 * cookie do servidor é de terceiro — o navegador não o guarda. Sem esta
 * contagem, o servidor via "zero giros" a cada clique e a pessoa ganhava
 * chance extra para sempre, sem nunca chegar aos 20%.
 *
 * Guarda só EM QUE GIRO a pessoa está, e o resultado que já recebeu. O que
 * cada giro vale continua sendo decisão do servidor: adiantar este número não
 * revela nem escolhe prêmio nenhum.
 */
const K_PERCURSO = "cz-roleta-percurso";

type Percurso = { giros: number; premio: string | null; codigo: string | null };

function lerPercurso(): Percurso {
  try {
    const cru = localStorage.getItem(K_PERCURSO);
    if (!cru) return { giros: 0, premio: null, codigo: null };
    const p = JSON.parse(cru) as Percurso;
    return {
      giros: Number.isInteger(p?.giros) && p.giros > 0 ? p.giros : 0,
      premio: typeof p?.premio === "string" ? p.premio : null,
      codigo: typeof p?.codigo === "string" ? p.codigo : null,
    };
  } catch {
    return { giros: 0, premio: null, codigo: null };
  }
}

function gravarPercurso(p: Percurso) {
  try {
    localStorage.setItem(K_PERCURSO, JSON.stringify(p));
  } catch {
    /* storage bloqueado: o percurso vale só enquanto a aba estiver aberta */
  }
}

function prefereMenosMovimento() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Rotação que deixa o gomo `i` sob o ponteiro.
 *
 * O gomo `i` nasce centrado em `i * PASSO` (0 = ponteiro, sentido horário).
 * Girar a roda em R leva esse centro para `i * PASSO + R`, e queremos isso em
 * 0 (mod 360) — daí o `- i * PASSO`. As voltas inteiras só dão espetáculo.
 *
 * O desvio existe para a roda não parar sempre no mesmo pixel: fica dentro do
 * gomo, com 8° de folga para não encostar na divisória, onde o resultado
 * ficaria ambíguo aos olhos de quem assiste.
 */
function anguloAlvo(i: number, de: number, voltasFixas?: number) {
  const voltas =
    voltasFixas ??
    ROLETA.voltasMin + Math.floor(Math.random() * (ROLETA.voltasMax - ROLETA.voltasMin + 1));
  // Ponto de parada dentro do gomo, com 6° de folga de cada divisória. Sem
  // isto a roda pararia sempre no mesmo pixel e dois giros entregariam que o
  // destino é fixo. Com isto, cada giro termina num lugar diferente do gomo —
  // e nos últimos graus ainda parece que vai parar no gomo vizinho.
  const desvio = (Math.random() - 0.5) * (PASSO - 12);
  // A partir da volta inteira seguinte, para o giro nunca ser curto quando a
  // roda já está parada num ângulo qualquer do giro anterior.
  const base = Math.ceil(de / 360) * 360;
  return base + 360 * voltas - i * PASSO + desvio;
}

type Fase = "carregando" | "pronto" | "girando" | "resultado";

type Props = {
  /**
   * Produto fixado pela rota (/up/sache). Cada página de upsell da Payt
   * aponta para uma rota, então a rota já diz o que a pessoa comprou.
   */
  produtoFixo?: ProdutoFunil;
};

export default function RoletaClient({ produtoFixo }: Props = {}) {
  const [fase, setFase] = useState<Fase>("carregando");
  const [vencedor, setVencedor] = useState(-1);
  const [codigo, setCodigo] = useState("");
  const [podeGirar, setPodeGirar] = useState(false);
  const [popupAberto, setPopupAberto] = useState(false);
  const [produto, setProduto] = useState<ProdutoFunil | null>(null);
  const [semSom, setSemSom] = useState(false);
  const [erro, setErro] = useState(false);

  const rodaRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef(0);
  /**
   * Trava do giro em curso.
   *
   * Em ref e não em `fase` porque o botão do popup dispara o giro seguinte
   * ainda com a fase em "resultado": esperar o React repintar para só então
   * liberar criaria uma janela em que o clique não faz nada. A ref muda no
   * mesmo tick do clique.
   */
  const girandoRef = useRef(false);
  /** Giros já feitos. Em ref porque o POST do clique precisa do valor atual. */
  const girosRef = useRef(0);
  /** Ângulo atual da roda, em graus. Fora do state: muda 60x por segundo. */
  const anguloRef = useRef(0);

  const aplicar = useCallback((graus: number) => {
    anguloRef.current = graus;
    if (rodaRef.current) rodaRef.current.style.transform = `rotate(${graus}deg)`;
  }, []);

  /**
   * Reaplica o ângulo sempre que a fase muda de rendering.
   *
   * Necessário porque quem já girou tem o ângulo definido ainda em "carregando",
   * quando a roda nem está no DOM — `aplicar` escreve em `rodaRef.current` nulo
   * e o transform se perde. Sem isto, quem volta à página vê a roda parada no
   * primeiro gomo enquanto o resultado anuncia outro.
   *
   * useLayoutEffect, não useEffect: com este a correção acontece antes da
   * pintura, então a roda nunca chega a aparecer na posição errada.
   */
  useLayoutEffect(() => {
    if (rodaRef.current) {
      rodaRef.current.style.transform = `rotate(${anguloRef.current}deg)`;
    }
  }, [fase]);

  useEffect(() => {
    let vivo = true;

    async function montar() {
      const query = new URLSearchParams(window.location.search);

      // `?reset=1` zera o percurso e recarrega limpo. Só para teste: sem isso,
      // reconferir a roleta exigiria limpar cookie e storage a cada rodada.
      if (query.get("reset") === "1") {
        limparFunil();
        try {
          localStorage.removeItem(K_PERCURSO);
        } catch {
          /* ignora */
        }
        try {
          await fetch("/api/roleta", { method: "DELETE" });
        } catch {
          /* segue mesmo assim: o recarregamento já tira o ?reset da URL */
        }
        // O caminho atual, e não "/up" fixo: /up1 redireciona para cá, e um
        // destino fixo tiraria o `?reset=1` de qualquer rota que reusasse
        // este componente.
        window.location.replace(window.location.pathname);
        return;
      }

      setSemSom(lerPreferenciaMudo());
      // `?p=` deixa o snippet pós-compra informar o produto; senão vale o
      // clique gravado na LP.
      const daUrl = query.get("p");
      setProduto(produtoFixo ?? (daUrl === "sache" || daUrl === "pack" ? daUrl : lerProduto()));

      // Quem já girou reencontra onde parou — o resultado não pode sumir num F5.
      // O servidor responde pelo cookie, que no iframe da Payt não existe;
      // então vale o percurso mais adiantado entre os dois.
      const local = lerPercurso();
      try {
        const r = await fetch(`/api/roleta?giros=${local.giros}`, { cache: "no-store" });
        if (!vivo) return;
        const estado = (await r.json()) as Resultado;
        girosRef.current = Math.max(estado.giros ?? 0, local.giros);

        const premioId = estado.premio ?? local.premio;
        const i = premioId ? PREMIOS.findIndex((p) => p.id === premioId) : -1;
        if (i >= 0) {
          setVencedor(i);
          setCodigo(estado.codigo ?? local.codigo ?? "");
          aplicar(-i * PASSO);
        }
        setPodeGirar(estado.podeGirar);
        // Sobrou giro: volta para o botão, com a roda parada onde estava.
        // Acabaram: mostra o resultado, sem reabrir o popup a cada visita.
        setFase(estado.podeGirar ? "pronto" : i >= 0 ? "resultado" : "pronto");
      } catch {
        if (!vivo) return;
        // Sem resposta do servidor não há giro possível. Melhor dizer isso do
        // que deixar um botão que não faz nada.
        setErro(true);
        setFase("pronto");
      }
    }

    void montar();
    return () => {
      vivo = false;
    };
  }, [aplicar]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const animarAte = useCallback(
    (i: number, aoParar: () => void) => {
      const reduzido = prefereMenosMovimento();
      const inicio = anguloRef.current;
      const alvo = reduzido
        ? anguloAlvo(i, inicio, 1)
        : anguloAlvo(i, inicio);

      /**
       * A posição da roda, em graus, a `ms` do início.
       *
       * Duas fases, e é isso que dá a tensão do fim:
       *
       *  A — ARRANQUE. A velocidade cai LINEARMENTE de `v0` até `v1` (que não é
       *      zero). Desaceleração constante, como o atrito de um eixo.
       *  B — RASTEJO. Começa exatamente em `v1` e cai até `v2`, cobrindo
       *      `grausRastejo` em `duracaoRastejoMs`. `v2` não é zero: caindo a
       *      zero, o último segundo cobria 3° e o fim morria antes da hora.
       *      Terminando a ~10°/s e travando ali — que é o que um pino faz —
       *      o último segundo ainda anda quase um pino inteiro.
       *
       * Uma curva só não faz as duas coisas. Com easeOutQuad a velocidade cai
       * até zero de uma vez: para o fim ser lento o bastante, o arranque tem
       * de ser fraco; para o arranque ter força, o fim chega rápido demais.
       * Quebrando em duas, `v1` é escolhido pelo rastejo que se quer (180° em
       * 5s = 72°/s) e o arranque fica livre para ser violento.
       *
       * `v1` sai do fim de A e entra em B sem degrau, então não há solavanco
       * na emenda — é o mesmo número nos dois lados.
       */
      function posicao(ms: number, duracao: number) {
        const total = alvo - inicio;
        // Em giro curto (menos movimento) o rastejo não pode comer a volta
        // inteira, senão `v0` sairia menor que `v1` e a roda ACELERARIA.
        const db = Math.min(ROLETA.duracaoRastejoMs, duracao * 0.35);
        const gb = Math.min(ROLETA.grausRastejo, total * 0.35);
        const da = duracao - db;
        const ga = total - gb;
        const v2 = ROLETA.velocidadeFinalGrausS;
        const v1 = (2 * gb) / (db / 1000) - v2;
        const v0 = (2 * ga) / (da / 1000) - v1;

        if (ms < da) {
          const u = ms / da;
          return inicio + (da / 1000) * (v0 * u + ((v1 - v0) * u * u) / 2);
        }
        const w = Math.min(1, (ms - da) / db);
        return (
          inicio + ga + (db / 1000) * (v1 * w + ((v2 - v1) * w * w) / 2)
        );
      }

      const duracao = reduzido ? 1200 : ROLETA.duracaoGiroMs;
      const t0 = performance.now();
      let ultimoPino = Math.floor(inicio / PASSO_PINO);
      let ultimoAngulo = inicio;
      let ultimoTempo = t0;

      function frame(agora: number) {
        const ms = agora - t0;
        const angulo = ms >= duracao ? alvo : posicao(ms, duracao);

        // Um clique por pino que cruza o ponteiro, com o volume caindo junto
        // da velocidade. É daqui que vem a sensação de peso — e no rastejo é
        // o que transforma o fim em "tic... tic..... tic": os pinos ficam
        // sozinhos, espaçados, sem nenhuma curva de volume à parte.
        const dt = Math.max(1, agora - ultimoTempo);
        const vel = Math.abs(angulo - ultimoAngulo) / (dt / 1000);
        const pino = Math.floor(angulo / PASSO_PINO);
        if (pino !== ultimoPino) {
          tique(Math.sqrt(Math.min(1, vel / 1100)));
          ultimoPino = pino;
        }
        ultimoAngulo = angulo;
        ultimoTempo = agora;

        aplicar(angulo);

        if (ms < duracao) {
          rafRef.current = requestAnimationFrame(frame);
          return;
        }
        aoParar();
      }

      rafRef.current = requestAnimationFrame(frame);
    },
    [aplicar],
  );

  const girar = useCallback(async () => {
    if (girandoRef.current || erro) return;
    girandoRef.current = true;

    // Precisa acontecer DENTRO do gesto: fora dele o navegador recusa criar o
    // AudioContext e o giro sai mudo.
    iniciarAudio();
    tocarGiro();
    setFase("girando");

    let estado: Resultado;
    try {
      const r = await fetch("/api/roleta", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giros: girosRef.current }),
      });
      estado = (await r.json()) as Resultado;
    } catch {
      girandoRef.current = false;
      setErro(true);
      setFase("pronto");
      return;
    }

    const i = estado.premio ? PREMIOS.findIndex((p) => p.id === estado.premio) : -1;
    if (i < 0) {
      girandoRef.current = false;
      setErro(true);
      setFase("pronto");
      return;
    }
    const premio = PREMIOS[i];

    track("ViewContent", { content_name: `roleta:${premio.id}`, content_type: "product" });

    animarAte(i, () => {
      girandoRef.current = false;
      girosRef.current = estado.giros ?? girosRef.current + 1;
      gravarPercurso({
        giros: girosRef.current,
        premio: premio.id,
        codigo: estado.codigo ?? null,
      });
      setVencedor(i);
      setCodigo(estado.codigo ?? "");
      setPodeGirar(estado.podeGirar);
      setFase("resultado");
      setPopupAberto(true);

      if (premio.tom === "nada") {
        tocarDerrota();
      } else {
        tocarVitoria();
        festa();
      }
    });
  }, [erro, animarAte]);

  /**
   * Confirmou a chance extra: o popup sai e a roda começa a girar no mesmo
   * gesto. Voltar para o botão obrigaria a pessoa a tocar duas vezes para uma
   * decisão que ela já tomou.
   */
  const girarDeNovo = useCallback(() => {
    setPopupAberto(false);
    void girar();
  }, [girar]);

  const alternarSom = useCallback(() => {
    iniciarAudio();
    definirMudo(!estaMudo());
    setSemSom(estaMudo());
  }, []);

  const premio = vencedor >= 0 ? PREMIOS[vencedor] : null;
  // Os 20% valem para os dois produtos. Casa com o que a pessoa comprou; sem
  // essa informação, carro. Kit exibido e objeto de 1 clique saem da MESMA
  // chave (lib/ofertaPosCompra): o produto da tela é sempre o cobrado.
  const oferta = ofertaPosCompra<KitRoleta>(produto, ROLETA.checkout, PAYT_ONECLICK.objetos);
  const outroKit = oferta.chave === "moto" ? ROLETA.checkout.carro : ROLETA.checkout.moto;

  if (fase === "carregando") {
    // Não renderiza a roda antes de saber onde esta pessoa parou: o gomo
    // vencedor apareceria por um frame no lugar errado.
    return <div className="roleta-caixa" style={{ aspectRatio: "400 / 452" }} aria-hidden="true" />;
  }

  /**
   * Dá para girar tocando agora?
   *
   * Não basta `fase === "pronto"`: quem fecha o popup da chance extra fica em
   * "resultado" com um giro ainda no bolso, e sem isto a pastilha não voltava —
   * a pessoa ficava olhando a roda sem nenhum jeito de girar.
   */
  const podeTocarGirar =
    !erro && (fase === "pronto" || (fase === "resultado" && podeGirar));

  return (
    <div className="relative w-full flex flex-col items-center">
      <Roleta
        rodaRef={rodaRef}
        vencedor={fase === "resultado" ? vencedor : -1}
        girando={fase === "girando"}
        onGirar={girar}
        podeGirar={podeTocarGirar}
      />

      {erro && (
        <p
          role="alert"
          className="mt-3 font-[family-name:var(--font-archivo)] text-red-300 text-xs text-center max-w-xs"
        >
          Não conseguimos falar com o servidor agora. Recarregue a página para
          girar — o seu pedido segue garantido.
        </p>
      )}

      {/* Som como ícone no canto: em linha, ele custava ~50px de altura que a
          roda usa melhor — e a página inteira precisa caber em uma tela. */}
      <button
        type="button"
        onClick={alternarSom}
        aria-pressed={semSom}
        aria-label={semSom ? "Ligar o som" : "Desligar o som"}
        className="fixed right-3 top-3 z-30 flex h-10 w-10 items-center justify-center
                   rounded-full border border-white/15 bg-black/40 text-white/55
                   hover:text-white hover:border-white/35 transition-colors"
      >
        {semSom ? <IconeMudo /> : <IconeSom />}
      </button>

      {/* Depois de fechar o popup a oferta continua ao alcance: um toque para
          reabrir, em vez de obrigar a pessoa a girar de novo para reencontrar
          o que ganhou. */}
      {fase === "resultado" && !popupAberto && premio && !podeGirar && (
        <button
          type="button"
          onClick={() => setPopupAberto(true)}
          className="font-[family-name:var(--font-archivo)] text-limao text-sm
                      underline underline-offset-4 hover:text-white transition-colors
                      absolute bottom-2"
        >
          Ver minha oferta
        </button>
      )}

      {/*
        Portal para o <body>, e não render aqui dentro.

        `z-50` só vale dentro do contexto de empilhamento em que o elemento
        nasce. Como a página põe a roda e o texto de apoio em blocos irmãos com
        `z-10`, o popup renderizado aqui ficava preso no bloco da roda — e o
        parágrafo seguinte, que vem depois no DOM, pintava por cima dele. O
        resultado era um popup com pedaços não clicáveis.

        No <body> ele não tem ancestral com contexto próprio, então nenhum
        rearranjo de layout futuro consegue enterrá-lo de novo.
      */}
      {/*
        Montado assim que HÁ prêmio, e não quando o popup abre: fechar apenas
        o esconde. O botão da Payt é ligado ao nó do <a> pelo script deles, e
        recriá-lo a cada abertura o deixaria sem vínculo — o cliente clicaria
        num botão morto na hora de comprar.

        A `key` pelo id do prêmio é o que preserva a entrada animada: trocar
        de prêmio remonta (o resultado final sobe da base como deve), mas
        abrir e fechar o mesmo prêmio não.
      */}
      {premio &&
        createPortal(
          <ResultadoPopup
            key={premio.id}
            premio={premio}
            codigo={codigo}
            chanceExtra={podeGirar}
            oferta={oferta}
            outroKit={outroKit}
            aberto={popupAberto}
            onFechar={() => setPopupAberto(false)}
            onGirarDeNovo={girarDeNovo}
          />,
          document.body,
        )}
    </div>
  );
}

/** Confete. Só chega junto do som de vitória, nunca da derrota. */
function festa() {
  if (prefereMenosMovimento()) return;
  import("canvas-confetti")
    .then(({ default: confetti }) => {
      const colors = ["#a9da00", "#83ce0d", "#ffffff"];
      confetti({ particleCount: 150, spread: 105, origin: { y: 0.35 }, colors, zIndex: 9999 });
      setTimeout(() => {
        confetti({ particleCount: 70, angle: 60, spread: 75, origin: { x: 0, y: 0.6 }, colors, zIndex: 9999 });
        confetti({ particleCount: 70, angle: 120, spread: 75, origin: { x: 1, y: 0.6 }, colors, zIndex: 9999 });
      }, 220);
    })
    .catch(() => {});
}

function IconeSom() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function IconeMudo() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="m16 9 5 6M21 9l-5 6" />
    </svg>
  );
}
