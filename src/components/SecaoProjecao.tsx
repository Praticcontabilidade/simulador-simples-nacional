import { useMemo } from "react";
import { TrendingUp } from "lucide-react";
import { Section, fmt, fmtPct } from "./ui";
import { projetarAnual } from "../lib/calculos";
import type { SimuladorState } from "../hooks/useSimulador";

interface Props {
  state: SimuladorState;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoProjecao({ state, update }: Props) {
  const projecao = useMemo(
    () =>
      projetarAnual(
        state.faturamento12Meses,
        state.faturamentoMes,
        state.crescimentoPctMensal,
        state.anexo,
        state.mesReferencia
      ),
    [state.faturamento12Meses, state.faturamentoMes, state.crescimentoPctMensal, state.anexo, state.mesReferencia]
  );

  const algumAlerta = projecao.some((m) => m.passouSublimite || m.passouLimite);

  return (
    <Section number={10} title="Projeção Anual (próximos 12 meses)">
      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
        <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0 flex items-center gap-1.5">
          <TrendingUp size={15} className="text-blue-700" />
          Crescimento mensal estimado (%)
          <span className="block text-xs text-gray-400 font-normal"></span>
        </label>
        <input
          type="number"
          step={0.5}
          min={-50}
          max={100}
          value={state.crescimentoPctMensal || ""}
          placeholder="0"
          onChange={(e) => update("crescimentoPctMensal", parseFloat(e.target.value) || 0)}
          className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>
      <p className="text-xs text-gray-400">
        Projeta o faturamento dos próximos 12 meses aplicando o crescimento informado sobre o faturamento
        do mês de referência, recalculando o RBT12 móvel, a faixa e o DAS mês a mês.
      </p>

      {state.faturamentoMes > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-100 text-xs">
                <th className="text-left px-2 py-1.5 font-semibold text-gray-700">Mês</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-700">Faturamento</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-700">RBT12</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-700">Faixa</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-700">Alíq. Efetiva</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-700">DAS</th>
              </tr>
            </thead>
            <tbody>
              {projecao.map((m) => (
                <tr
                  key={m.competencia}
                  className={`border-t border-gray-100 text-xs ${
                    m.passouLimite ? "bg-red-50" : m.passouSublimite ? "bg-orange-50" : m.mudouFaixa ? "bg-yellow-50" : ""
                  }`}
                >
                  <td className="px-2 py-1 font-mono">
                    {m.competencia}
                    {m.passouLimite && <span className="ml-1 text-red-600 font-bold" title="RBT12 acima de R$ 4,8mi — exclusão do Simples">⛔</span>}
                    {!m.passouLimite && m.passouSublimite && <span className="ml-1 text-orange-500 font-bold" title="RBT12 acima de R$ 3,6mi — ICMS/ISS fora do DAS">⚠</span>}
                    {m.mudouFaixa && !m.passouSublimite && !m.passouLimite && <span className="ml-1 text-yellow-600" title="Mudança de faixa">▲</span>}
                  </td>
                  <td className="text-right px-2 py-1 font-mono">{fmt(m.faturamento)}</td>
                  <td className="text-right px-2 py-1 font-mono text-gray-500">{fmt(m.rbt12)}</td>
                  <td className="text-center px-2 py-1 font-mono">{m.faixa}</td>
                  <td className="text-right px-2 py-1 font-mono">{fmtPct(m.aliquotaEfetiva)}</td>
                  <td className="text-right px-2 py-1 font-mono font-semibold">{fmt(m.das)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-gray-300 bg-green-50 font-semibold text-xs">
                <td className="px-2 py-1.5" colSpan={5}>Total de DAS projetado (12 meses)</td>
                <td className="text-right px-2 py-1.5 font-mono text-green-800">
                  {fmt(projecao.reduce((a, m) => a + m.das, 0))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-gray-400">Informe o faturamento do mês (Seção 3) para gerar a projeção.</p>
      )}

      {algumAlerta && (
        <div className="text-xs text-gray-500 space-y-0.5">
          <p>⚠ = ultrapassa o sublimite de R$ 3,6 mi (ICMS/ISS fora do DAS) | ⛔ = ultrapassa R$ 4,8 mi (exclusão do Simples) | ▲ = mudança de faixa</p>
        </div>
      )}
    </Section>
  );
}
