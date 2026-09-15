import { useMemo, useState } from "react";
import { fmt } from "./ui";
import { Grafico, PALETA, moedaCurta, moedaCompleta, opcoesBase } from "./Grafico";
import type { ChartConfiguration } from "chart.js";
import {
  projetarTransicao,
  TEXTO_METODOLOGIA,
  TEXTO_LEITURA,
  TEXTO_RESSALVA,
  type CenarioProjecao,
} from "../lib/projecaoTransicao";
import type { ParametrosReforma, ResultadoReforma } from "../lib/calculosReformaHibrido";

function pct1(fracao: number): string {
  const sinal = fracao > 0 ? "+" : "";
  return (
    sinal +
    (fracao * 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) +
    "%"
  );
}

interface Props {
  resultado: ResultadoReforma;
  parametros: ParametrosReforma;
  faturamentoMes: number;
}

export function SecaoProjecaoTransicao({ resultado, parametros, faturamentoMes }: Props) {
  // O cenario e so uma lente sobre o mesmo calculo — nao cria estado de parametro.
  const [cenario, setCenario] = useState<CenarioProjecao>("unificado");

  const projecao = useMemo(
    () => projetarTransicao({ resultado, parametros, cenario, faturamentoMes }),
    [resultado, parametros, cenario, faturamentoMes]
  );

  const configGrafico: ChartConfiguration = useMemo(
    () => ({
      type: "line",
      data: {
        labels: projecao.linhas.map((l) => String(l.ano)),
        datasets: [
          {
            label: "Total a pagar no ano",
            data: projecao.linhas.map((l) => l.total),
            borderColor: PALETA.reforma,
            backgroundColor: "rgba(13, 148, 136, 0.10)",
            borderWidth: 2,
            fill: true,
            tension: 0.25,
            pointRadius: projecao.linhas.map((_, i) =>
              i === 0 || i === projecao.linhas.length - 1 ? 6 : 3
            ),
            pointHoverRadius: 7,
            pointBackgroundColor: PALETA.reforma,
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        ...opcoesBase,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (ctx) => `Total: ${moedaCompleta(ctx.parsed.y)}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: PALETA.texto, font: { size: 11 } } },
          y: {
            beginAtZero: true,
            grid: { color: PALETA.grade },
            ticks: {
              color: PALETA.texto,
              font: { size: 10 },
              callback: (v) => moedaCurta(Number(v)),
            },
          },
        },
      },
    }),
    [projecao]
  );

  const temDados = projecao.totalBase2026 > 0;

  return (
    <div className="rounded-lg border border-teal-200 shadow-sm overflow-hidden mb-4">
      <div className="bg-teal-800 text-white px-4 py-2 flex items-center gap-2">
        <span className="font-semibold text-sm uppercase tracking-wide">Projeção 2026–2033</span>
      </div>
      <div className="p-4 bg-white space-y-3">
        {/* Cenário projetado */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-500">Projetar a partir do:</span>
          <button
            type="button"
            onClick={() => setCenario("unificado")}
            className={`rounded px-2.5 py-1 border transition-colors ${
              cenario === "unificado"
                ? "border-teal-600 bg-teal-50 text-teal-800 font-semibold"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            Cenário A — DAS unificado
          </button>
          <button
            type="button"
            onClick={() => setCenario("hibrido")}
            className={`rounded px-2.5 py-1 border transition-colors ${
              cenario === "hibrido"
                ? "border-teal-600 bg-teal-50 text-teal-800 font-semibold"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            Cenário B — regime híbrido
          </button>
        </div>

        {temDados ? (
          <>
            <Grafico
              config={configGrafico}
              altura={220}
              ariaLabel={`Gráfico de linha da evolução do total a pagar por ano entre 2026 e 2033, no ${
                cenario === "unificado" ? "cenário A, DAS unificado" : "cenário B, regime híbrido"
              }, partindo de ${fmt(projecao.totalBase2026)} em 2026 e chegando a ${fmt(
                projecao.linhas[projecao.linhas.length - 1].total
              )} em 2033. Os valores exatos estão na tabela abaixo.`}
            />

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100 text-xs">
                    <th className="text-left px-2 py-1.5 font-semibold text-gray-700">Ano</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-gray-700">Sistema antigo</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-gray-700">IBS novo</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-gray-700">CBS novo</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-gray-700">Total a pagar</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-gray-700">vs. 2026</th>
                  </tr>
                </thead>
                <tbody>
                  {projecao.linhas.map((linha) => (
                    <tr
                      key={linha.ano}
                      className={`border-t border-gray-100 text-xs ${
                        linha.ano === 2033 ? "bg-teal-50" : ""
                      }`}
                    >
                      <td className="px-2 py-1 font-mono font-semibold">{linha.ano}</td>
                      <td className="text-right px-2 py-1 font-mono text-gray-600">
                        {fmt(linha.sistemaAntigo)}
                      </td>
                      <td className="text-right px-2 py-1 font-mono text-gray-600">{fmt(linha.ibs)}</td>
                      <td className="text-right px-2 py-1 font-mono text-gray-600">{fmt(linha.cbs)}</td>
                      <td className="text-right px-2 py-1 font-mono font-semibold">{fmt(linha.total)}</td>
                      <td
                        className={`text-right px-2 py-1 font-mono ${
                          linha.variacaoVs2026 > 0
                            ? "text-red-600"
                            : linha.variacaoVs2026 < 0
                            ? "text-green-700"
                            : "text-gray-400"
                        }`}
                      >
                        {linha.ano === 2026 ? "—" : pct1(linha.variacaoVs2026)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-400">
            Informe o faturamento do mês no simulador principal para gerar a projeção.
          </p>
        )}

        <div className="bg-teal-50 border border-teal-100 rounded px-3 py-2 text-xs text-teal-800 leading-relaxed">
          <p className="font-semibold mb-1">Como esta projeção é calculada</p>
          <p>{TEXTO_METODOLOGIA}</p>
          <p className="mt-1.5">{TEXTO_RESSALVA}</p>
        </div>

        <div className="bg-orange-50 border border-orange-200 rounded px-3 py-2 text-xs text-orange-800 leading-relaxed">
          <p className="font-semibold mb-1">⚠️ Como ler estes números</p>
          <p>{TEXTO_LEITURA}</p>
        </div>

        <p className="text-[11px] text-gray-400 leading-relaxed">
          A divisão entre IBS e CBS segue a proporção das alíquotas de referência definidas em
          “Parâmetros da simulação” ({(projecao.participacaoIBS * 100).toFixed(1)}% IBS /{" "}
          {(projecao.participacaoCBS * 100).toFixed(1)}% CBS). Alterar qualquer parâmetro lá
          recalcula esta tabela e este gráfico.
        </p>
      </div>
    </div>
  );
}
