import { fmt, fmtPct } from "./ui";
import type { ResultadoCalculo } from "../lib/calculos";
import type { ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";

interface Props {
  resultadoSN: ResultadoCalculo;
  resultadoLP: ResultadoLucroPresumido;
  faturamentoMes: number;
  pagaProLabore: boolean;
}

export function SecaoComparativo({ resultadoSN, resultadoLP, faturamentoMes, pagaProLabore }: Props) {
  const snMenor = resultadoSN.totalTributosEncargos <= resultadoLP.totalTributosEncargos;
  const lpMenor = resultadoLP.totalTributosEncargos < resultadoSN.totalTributosEncargos;

  return (
    <div className="rounded-lg border-2 border-orange-400 shadow-md overflow-hidden mb-4">
      <div className="bg-orange-500 text-white px-4 py-3 flex items-center gap-2">
        <span className="text-lg">⚖️</span>
        <span className="font-bold text-sm uppercase tracking-wide">Quadro Comparativo — Simples Nacional × Lucro Presumido</span>
      </div>

      <div className="p-4 bg-white">
        {/* Cards comparativos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {/* Simples Nacional */}
          <div className={`rounded-lg border-2 p-4 ${snMenor ? "border-green-500 bg-green-50" : "border-gray-200 bg-gray-50"}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-800 text-sm">Simples Nacional</h3>
              {snMenor && (
                <span className="bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">✓ MENOR CUSTO</span>
              )}
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total tributos e encargos</span>
                <span className={`font-mono font-bold ${snMenor ? "text-green-700" : "text-gray-800"}`}>
                  {fmt(resultadoSN.totalTributosEncargos)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Carga tributária efetiva</span>
                <span className={`font-mono font-bold ${snMenor ? "text-green-700" : "text-gray-800"}`}>
                  {faturamentoMes > 0 ? fmtPct(resultadoSN.cargaTributariaEfetiva) : "—"}
                </span>
              </div>
              {pagaProLabore && (
                <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                  <span className="text-gray-500 text-xs">Pró-labore líquido</span>
                  <span className="font-mono text-xs text-gray-700">{fmt(resultadoSN.prolaboreLiquido)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Lucro Presumido */}
          <div className={`rounded-lg border-2 p-4 ${lpMenor ? "border-green-500 bg-green-50" : "border-gray-200 bg-gray-50"}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-800 text-sm">Lucro Presumido</h3>
              {lpMenor && (
                <span className="bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">✓ MENOR CUSTO</span>
              )}
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total tributos e encargos</span>
                <span className={`font-mono font-bold ${lpMenor ? "text-green-700" : "text-gray-800"}`}>
                  {fmt(resultadoLP.totalTributosEncargos)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Carga tributária efetiva</span>
                <span className={`font-mono font-bold ${lpMenor ? "text-green-700" : "text-gray-800"}`}>
                  {faturamentoMes > 0 ? fmtPct(resultadoLP.cargaTributariaEfetiva) : "—"}
                </span>
              </div>
              {pagaProLabore && (
                <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                  <span className="text-gray-500 text-xs">Pró-labore líquido</span>
                  <span className="font-mono text-xs text-gray-700">{fmt(resultadoLP.prolaboreLiquido)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Diferença */}
        {faturamentoMes > 0 && (
          <div className="bg-orange-50 border border-orange-200 rounded px-4 py-2 text-sm text-center mb-4">
            <span className="text-orange-800">
              Diferença entre os regimes:{" "}
              <strong className="font-mono">
                {fmt(Math.abs(resultadoSN.totalTributosEncargos - resultadoLP.totalTributosEncargos))}
              </strong>
              {" "}({fmtPct(Math.abs(resultadoSN.cargaTributariaEfetiva - resultadoLP.cargaTributariaEfetiva))} do faturamento) —{" "}
              o {snMenor ? "Simples Nacional" : "Lucro Presumido"} é mais vantajoso neste mês.
            </span>
          </div>
        )}

        {/* Tabela lado a lado */}
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-3 py-2 font-semibold text-gray-700"></th>
                <th className={`text-right px-3 py-2 font-semibold ${snMenor ? "text-green-700" : "text-gray-700"}`}>
                  Simples Nacional {snMenor ? "✓" : ""}
                </th>
                <th className={`text-right px-3 py-2 font-semibold ${lpMenor ? "text-green-700" : "text-gray-700"}`}>
                  Lucro Presumido {lpMenor ? "✓" : ""}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1.5 text-gray-600">Total tributos e encargos</td>
                <td className={`text-right px-3 py-1.5 font-mono ${snMenor ? "text-green-700 font-bold" : ""}`}>
                  {fmt(resultadoSN.totalTributosEncargos)}
                </td>
                <td className={`text-right px-3 py-1.5 font-mono ${lpMenor ? "text-green-700 font-bold" : ""}`}>
                  {fmt(resultadoLP.totalTributosEncargos)}
                </td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1.5 text-gray-600">Carga tributária efetiva</td>
                <td className={`text-right px-3 py-1.5 font-mono ${snMenor ? "text-green-700 font-bold" : ""}`}>
                  {faturamentoMes > 0 ? fmtPct(resultadoSN.cargaTributariaEfetiva) : "—"}
                </td>
                <td className={`text-right px-3 py-1.5 font-mono ${lpMenor ? "text-green-700 font-bold" : ""}`}>
                  {faturamentoMes > 0 ? fmtPct(resultadoLP.cargaTributariaEfetiva) : "—"}
                </td>
              </tr>
              {pagaProLabore && (
                <tr className="border-t border-gray-100">
                  <td className="px-3 py-1.5 text-gray-600">Pró-labore líquido</td>
                  <td className="text-right px-3 py-1.5 font-mono">{fmt(resultadoSN.prolaboreLiquido)}</td>
                  <td className="text-right px-3 py-1.5 font-mono">{fmt(resultadoLP.prolaboreLiquido)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Alerta */}
        <div className="bg-yellow-50 border border-yellow-300 rounded px-4 py-3 text-xs text-yellow-800 leading-relaxed">
          <p className="font-semibold mb-1">⚠️ Atenção — leia antes de tomar decisões</p>
          <p>
            Esta comparação considera apenas o mês de referência informado. A decisão entre regimes deve considerar também
            a <strong>média anual de faturamento</strong>, sazonalidade, limites de receita
            (<strong>R$ 4,8 milhões/ano</strong> para o Simples e <strong>R$ 78 milhões/ano</strong> para o Lucro Presumido),
            obrigações acessórias e a <strong>apuração trimestral oficial do IRPJ/CSLL</strong> no Lucro Presumido.
            Consulte um contador para análise completa.
          </p>
        </div>
      </div>
    </div>
  );
}
