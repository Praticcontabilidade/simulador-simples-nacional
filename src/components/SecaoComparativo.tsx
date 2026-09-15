import { useMemo } from "react";
import { fmt, fmtPct } from "./ui";
import { Grafico, PALETA, moedaCurta, moedaCompleta, opcoesBase } from "./Grafico";
import type { ChartConfiguration } from "chart.js";
import type { ResultadoCalculo } from "../lib/calculos";
import type { ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";
import type { ResultadoLucroReal } from "../lib/calculosLucroReal";

interface Props {
  resultadoSN: ResultadoCalculo;
  resultadoLP: ResultadoLucroPresumido;
  resultadoLR: ResultadoLucroReal;
  faturamentoMes: number;
  pagaProLabore: boolean;
}

interface Regime {
  nome: string;
  tributos: number;
  encargos: number;
  total: number;
  cargaTributariaEfetiva: number;
  prolaboreLiquido: number;
}

/** Cartao de um regime: mesma estrutura, padding e linhas para os tres. */
function CardRegime({
  regime,
  menorCusto,
  faturamentoMes,
  pagaProLabore,
}: {
  regime: Regime;
  menorCusto: boolean;
  faturamentoMes: number;
  pagaProLabore: boolean;
}) {
  return (
    <div
      className={`h-full flex flex-col rounded-lg border-2 p-4 ${
        menorCusto ? "border-green-500 bg-green-50" : "border-gray-200 bg-gray-50"
      }`}
    >
      <div className="flex items-start justify-between gap-1 mb-3">
        <h3 className="font-bold text-gray-800 text-sm leading-tight">{regime.nome}</h3>
        {menorCusto && (
          <span className="bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
            ✓ MENOR CUSTO
          </span>
        )}
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-gray-600">Tributos sobre o faturamento</span>
          <span className="font-mono text-gray-700 whitespace-nowrap">{fmt(regime.tributos)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600">Encargos sobre FolPag</span>
          <span className="font-mono text-gray-700 whitespace-nowrap">{fmt(regime.encargos)}</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-gray-200 pt-1.5">
          <span className="text-gray-700 font-semibold">Total tributos e encargos</span>
          <span className={`font-mono font-bold whitespace-nowrap ${menorCusto ? "text-green-700" : "text-gray-800"}`}>
            {fmt(regime.total)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600">Carga tributária efetiva</span>
          <span className={`font-mono font-bold whitespace-nowrap ${menorCusto ? "text-green-700" : "text-gray-800"}`}>
            {faturamentoMes > 0 ? fmtPct(regime.cargaTributariaEfetiva) : "—"}
          </span>
        </div>
        {pagaProLabore && (
          <div className="flex justify-between gap-2 border-t border-gray-200 pt-2 mt-2">
            <span className="text-gray-500">Pró-labore líquido</span>
            <span className="font-mono text-gray-700 whitespace-nowrap">{fmt(regime.prolaboreLiquido)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function SecaoComparativo({
  resultadoSN,
  resultadoLP,
  resultadoLR,
  faturamentoMes,
  pagaProLabore,
}: Props) {
  const regimes: Regime[] = [
    {
      nome: "Simples Nacional",
      tributos: resultadoSN.dasAjustado,
      encargos: resultadoSN.cppPatronalProLabore + resultadoSN.totalEncargosFunc,
      total: resultadoSN.totalTributosEncargos,
      cargaTributariaEfetiva: resultadoSN.cargaTributariaEfetiva,
      prolaboreLiquido: resultadoSN.prolaboreLiquido,
    },
    {
      nome: "Lucro Presumido",
      tributos: resultadoLP.impostos.totalImpostos,
      encargos: resultadoLP.cppPatronalProLabore + resultadoLP.totalEncargosFunc,
      total: resultadoLP.totalTributosEncargos,
      cargaTributariaEfetiva: resultadoLP.cargaTributariaEfetiva,
      prolaboreLiquido: resultadoLP.prolaboreLiquido,
    },
    {
      nome: "Lucro Real",
      tributos: resultadoLR.impostos.totalImpostos,
      encargos: resultadoLR.cppPatronalProLabore + resultadoLR.totalEncargosFunc,
      total: resultadoLR.totalTributosEncargos,
      cargaTributariaEfetiva: resultadoLR.cargaTributariaEfetiva,
      prolaboreLiquido: resultadoLR.prolaboreLiquido,
    },
  ];

  // Em caso de empate, o badge fica com o primeiro da ordem (Simples, Presumido, Real).
  const indiceMenor = regimes.reduce(
    (menor, r, i) => (r.total < regimes[menor].total ? i : menor),
    0
  );
  const vencedor = regimes[indiceMenor];
  const segundo = regimes
    .filter((_, i) => i !== indiceMenor)
    .reduce((menor, r) => (r.total < menor.total ? r : menor));
  const diferenca = segundo.total - vencedor.total;
  const diferencaCarga = segundo.cargaTributariaEfetiva - vencedor.cargaTributariaEfetiva;

  // Uma cor por regime, a mesma dos cabecalhos dos blocos; o vencedor em verde.
  const coresRegime = [PALETA.simples, PALETA.presumido, PALETA.real];

  const configBarras: ChartConfiguration = useMemo(
    () => ({
      type: "bar",
      data: {
        labels: regimes.map((r) => r.nome),
        datasets: [
          {
            label: "Total de tributos e encargos no mês",
            data: regimes.map((r) => r.total),
            backgroundColor: regimes.map((_, i) =>
              i === indiceMenor ? PALETA.destaque : coresRegime[i]
            ),
            borderRadius: 4,
            maxBarThickness: 90,
          },
        ],
      },
      options: {
        ...opcoesBase,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (ctx) => moedaCompleta(ctx.parsed.y) },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: PALETA.texto, font: { size: 11 } } },
          y: {
            beginAtZero: true,
            grid: { color: PALETA.grade },
            ticks: { color: PALETA.texto, font: { size: 10 }, callback: (v) => moedaCurta(Number(v)) },
          },
        },
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [regimes.map((r) => r.total).join("|"), indiceMenor]
  );

  return (
    <div className="rounded-lg border-2 border-orange-400 shadow-md overflow-hidden mb-4">
      <div className="bg-orange-500 text-white px-4 py-3 flex items-center gap-2">
        <span className="text-lg">⚖️</span>
        <span className="font-bold text-sm uppercase tracking-wide">
          Quadro Comparativo — Simples Nacional × Lucro Presumido × Lucro Real
        </span>
      </div>

      <div className="p-4 bg-white">
        {/* Cards comparativos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 items-stretch">
          {regimes.map((regime, i) => (
            <CardRegime
              key={regime.nome}
              regime={regime}
              menorCusto={i === indiceMenor}
              faturamentoMes={faturamentoMes}
              pagaProLabore={pagaProLabore}
            />
          ))}
        </div>

        {/* Gráfico comparativo — complementa os cartões acima */}
        {faturamentoMes > 0 && (
          <div className="mb-4">
            <Grafico
              config={configBarras}
              altura={200}
              ariaLabel={`Gráfico de barras comparando o total de tributos e encargos no mês por regime: ${regimes
                .map((r) => `${r.nome}, ${fmt(r.total)}`)
                .join("; ")}. Menor custo: ${vencedor.nome}. Os valores exatos estão nos cartões acima.`}
            />
          </div>
        )}

        {/* Diferença */}
        {faturamentoMes > 0 && (
          <div className="bg-orange-50 border border-orange-200 rounded px-4 py-2 text-sm text-center mb-4">
            <span className="text-orange-800">
              O <strong>{vencedor.nome}</strong> é o regime mais vantajoso neste mês:{" "}
              <strong className="font-mono">{fmt(diferenca)}</strong>{" "}
              ({fmtPct(diferencaCarga)} do faturamento) a menos que o {segundo.nome}, o segundo colocado.
            </span>
          </div>
        )}

        {/* Alerta */}
        <div className="bg-yellow-50 border border-yellow-300 rounded px-4 py-3 text-xs text-yellow-800 leading-relaxed">
          <p className="font-semibold mb-1">⚠️ Atenção — leia antes de tomar decisões</p>
          <p>
            Esta comparação considera apenas o mês de referência informado. A decisão entre regimes deve considerar também
            a <strong>média anual de faturamento</strong>, sazonalidade, limites de receita
            (<strong>R$ 4,8 milhões/ano</strong> para o Simples e <strong>R$ 78 milhões/ano</strong> para o Lucro Presumido),
            obrigações acessórias e a <strong>apuração trimestral oficial do IRPJ/CSLL</strong> no Lucro Presumido.
            O <strong>Lucro Real não tem limite de faturamento</strong> — diferentemente do Simples e do Presumido — e é
            <strong> obrigatório</strong> para as atividades e faixas de faturamento que a lei determina, como instituições
            financeiras e empresas com receita superior a R$ 78 milhões no ano anterior.
          </p>
        </div>
      </div>
    </div>
  );
}
