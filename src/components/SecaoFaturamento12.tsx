import { Section, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";

interface Props {
  state: SimuladorState;
  resultado: { rbt12: number; rbt12Proporcional: number; rbt12Considerado: number; faturamentoMedioMensal: number; mesesAtividade: number };
  updateFaturamento12: (index: number, value: number) => void;
}

function getLabelMes(mesReferencia: string, index: number): string {
  if (!mesReferencia) return `Mês ${index + 1}`;
  const [ano, mes] = mesReferencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 - 12 + index, 1);
  return d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
}

export function SecaoFaturamento12({ state, resultado, updateFaturamento12 }: Props) {
  return (
    <Section number={2} title="Faturamento dos Últimos 12 Meses (RBT12)">
      <p className="text-xs text-gray-500">
        Informe o faturamento bruto de cada um dos 12 meses anteriores ao mês de referência.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {state.faturamento12Meses.map((val, i) => (
          <div key={i} className="flex flex-col gap-0.5">
            <label className="text-xs text-gray-500">{getLabelMes(state.mesReferencia, i)}</label>
            <input
              type="number"
              min={0}
              step={0.01}
              value={val || ""}
              placeholder="0,00"
              onChange={(e) => updateFaturamento12(i, parseFloat(e.target.value) || 0)}
              className="border border-gray-300 rounded px-2 py-1 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
        <div className="bg-green-100 rounded px-3 py-2 text-sm">
          <span className="text-gray-600">RBT12 (soma dos 12 meses):</span>{" "}
          <span className="font-semibold text-green-800 font-mono">{fmt(resultado.rbt12)}</span>
        </div>
        {resultado.mesesAtividade < 12 && (
          <div className="bg-green-100 rounded px-3 py-2 text-sm">
            <span className="text-gray-600">RBT12 proporcionalizado:</span>{" "}
            <span className="font-semibold text-green-800 font-mono">{fmt(resultado.rbt12Proporcional)}</span>
          </div>
        )}
        <div className="bg-green-200 rounded px-3 py-2 text-sm">
          <span className="text-gray-700 font-semibold">RBT12 considerado p/ enquadramento:</span>{" "}
          <span className="font-bold text-green-900 font-mono">{fmt(resultado.rbt12Considerado)}</span>
        </div>
        <div className="bg-green-100 rounded px-3 py-2 text-sm">
          <span className="text-gray-600">Faturamento médio mensal:</span>{" "}
          <span className="font-semibold text-green-800 font-mono">{fmt(resultado.faturamentoMedioMensal)}</span>
        </div>
      </div>
    </Section>
  );
}
