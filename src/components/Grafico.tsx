import { useEffect, useRef, useState } from "react";
import type { Chart, ChartConfiguration } from "chart.js";

/**
 * Paleta extraida das classes Tailwind ja usadas no simulador — cada modulo
 * mantem nos graficos a mesma cor que ja tem nos cabecalhos e molduras.
 */
export const PALETA = {
  simples: "#1e3a8a", // blue-900
  simplesMedio: "#1d4ed8", // blue-700
  simplesClaro: "#3b82f6", // blue-500
  simplesPalido: "#93c5fd", // blue-300
  presumido: "#6b21a8", // purple-800
  real: "#3730a3", // indigo-800
  comparativo: "#f97316", // orange-500
  reforma: "#0d9488", // teal-600
  destaque: "#16a34a", // green-600
  neutro: "#9ca3af", // gray-400
  grade: "#e5e7eb", // gray-200
  texto: "#4b5563", // gray-600
};

/** Tons derivados da cor principal, para series com muitas fatias. */
export const TONS_SIMPLES = [
  PALETA.simples,
  PALETA.simplesMedio,
  PALETA.simplesClaro,
  PALETA.simplesPalido,
  PALETA.reforma,
  PALETA.presumido,
  PALETA.comparativo,
  PALETA.neutro,
];

/**
 * O Chart.js entra por import dinamico: se o chunk nao carregar (rede fora,
 * cache corrompido), o grafico simplesmente nao aparece e a tabela ao lado
 * continua intacta — nunca derruba o restante da pagina.
 */
let chartJsPromise: Promise<typeof import("chart.js/auto")> | null = null;

function carregarChartJs() {
  if (!chartJsPromise) {
    chartJsPromise = import("chart.js/auto");
  }
  return chartJsPromise;
}

interface Props {
  config: ChartConfiguration;
  /** Descricao do grafico para leitores de tela. */
  ariaLabel: string;
  /** Altura do container em pixels (o grafico e responsivo na largura). */
  altura?: number;
}

export function Grafico({ config, ariaLabel, altura = 220 }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [largura, setLargura] = useState(0);

  useEffect(() => {
    let cancelado = false;

    carregarChartJs()
      .then(({ default: ChartJS }) => {
        if (cancelado || !canvasRef.current) return;
        // Recria a cada mudanca de config OU de largura do container. Na
        // construcao o Chart.js mede o container corretamente, o que torna a
        // recriacao mais confiavel que pedir um resize; e barato, porque cada
        // grafico aqui tem no maximo uma duzia de pontos.
        chartRef.current?.destroy();
        chartRef.current = new ChartJS(canvasRef.current, config);
      })
      .catch(() => {
        if (!cancelado) setFalhou(true);
      });

    return () => {
      cancelado = true;
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [config, largura]);

  /**
   * Observa a largura do container por dois caminhos, porque nenhum cobre tudo:
   * o ResizeObserver pega mudancas de layout sem resize de janela (um bloco que
   * abre, uma coluna que aparece) e o listener de janela cobre ambientes em que
   * o ResizeObserver nao dispara. So arredondamentos maiores que 1px contam,
   * para nao recriar o grafico a cada fracao de pixel.
   */
  useEffect(() => {
    const alvo = wrapperRef.current;
    if (!alvo) return;

    const medir = () => {
      const atual = Math.round(alvo.getBoundingClientRect().width);
      setLargura((anterior) => (Math.abs(anterior - atual) > 1 ? atual : anterior));
    };

    medir();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    observer?.observe(alvo);
    window.addEventListener("resize", medir);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, []);

  if (falhou) return null;

  return (
    // overflow-hidden e a rede de seguranca: mesmo que o canvas nao encolha a
    // tempo, a pagina nunca ganha rolagem horizontal por causa do grafico.
    <div
      ref={wrapperRef}
      className="relative w-full max-w-full overflow-hidden"
      style={{ height: altura }}
    >
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}

/** Formata valores do eixo/tooltip em reais, sem centavos nos eixos. */
export function moedaCurta(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

export function moedaCompleta(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Opcoes comuns: responsivo, sem manter proporcao (a altura vem do container). */
export const opcoesBase = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 300 },
} as const;
