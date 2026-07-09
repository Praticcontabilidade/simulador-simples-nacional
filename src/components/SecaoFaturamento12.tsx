import { useState, useMemo } from "react";
import { TrendingUp } from "lucide-react";
import { Section, InputMoney, Toggle, CampoImportado, fmt } from "./ui";
import { calcularCrescimentoMedioMensal } from "../lib/calculos";
import type { SimuladorState } from "../hooks/useSimulador";

interface Props {
  state: SimuladorState;
  resultado: { rbt12: number; rbt12Proporcional: number; rbt12Considerado: number; faturamentoMedioMensal: number; mesesAtividade: number };
  updateFaturamento12: (index: number, value: number) => void;
  updateFaturamento12Todos: (value: number) => void;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  isImportado: (chave: string) => boolean;
}

function getLabelMes(mesReferencia: string, index: number): string {
  if (!mesReferencia) return `Mês ${index + 1}`;
  const [ano, mes] = mesReferencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 - 12 + index, 1);
  return d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
}

export function SecaoFaturamento12({ state, resultado, updateFaturamento12, updateFaturamento12Todos, update, isImportado }: Props) {
  const [modoFlat, setModoFlat] = useState(false);
  const [valorFlat, setValorFlat] = useState(0);

  const crescimento6 = useMemo(
    () => calcularCrescimentoMedioMensal(state.faturamento12Meses, 6),
    [state.faturamento12Meses]
  );
  const crescimento12 = useMemo(
    () => calcularCrescimentoMedioMensal(state.faturamento12Meses, 12),
    [state.faturamento12Meses]
  );

  function fmtCrescimento(c: number | null): string {
    if (c === null) return "—";
    const pct = c * 100;
    return `${pct >= 0 ? "+" : ""}${pct.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.`;
  }

  function aplicarFlat(valor: number) {
    setValorFlat(valor);
    updateFaturamento12Todos(valor);
  }

  return (
    <Section number={2} title="Faturamento dos Últimos 12 Meses (RBT12)">
      <p className="text-xs text-gray-500">
        Informe o faturamento bruto de cada um dos 12 meses anteriores ao mês de referência.
      </p>

      {/* Modo valor fixo / média */}
      <div className="bg-blue-50 border border-blue-100 rounded px-3 py-2 space-y-2">
        <Toggle
          label="Usar o mesmo valor em todos os meses (média ou valor fixo)"
          checked={modoFlat}
          onChange={(v) => setModoFlat(v)}
        />
        {modoFlat && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="text-xs text-gray-600 sm:w-64 shrink-0">
              Valor mensal a aplicar em todos os 12 meses
            </label>
            <div className="flex-1">
              <InputMoney value={valorFlat} onChange={aplicarFlat} />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {state.faturamento12Meses.map((val, i) => (
          <div key={i} className="flex flex-col gap-0.5">
            <label className="text-xs text-gray-500">{getLabelMes(state.mesReferencia, i)}</label>
            <CampoImportado imported={isImportado(`fat12-${i}`)}>
              <InputMoney compact value={val} onChange={(v) => updateFaturamento12(i, v)} />
            </CampoImportado>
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

      {/* Crescimento médio mensal */}
      <div className="bg-blue-50 border border-blue-100 rounded px-3 py-2">
        <p className="text-xs font-semibold text-blue-800 uppercase tracking-wide flex items-center gap-1 mb-2">
          <TrendingUp size={13} />
          Crescimento médio mensal do faturamento
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-600">Últimos 6 meses: <strong className="font-mono text-blue-900">{fmtCrescimento(crescimento6)}</strong></span>
            {crescimento6 !== null && (
              <button
                onClick={() => update("crescimentoPctMensal", Math.round(crescimento6 * 10000) / 100)}
                className="text-xs bg-blue-700 hover:bg-blue-800 text-white px-2 py-1 rounded shrink-0"
                title="Usar como critério da projeção anual (Seção 10)"
              >
                Usar na projeção
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-600">Últimos 12 meses: <strong className="font-mono text-blue-900">{fmtCrescimento(crescimento12)}</strong></span>
            {crescimento12 !== null && (
              <button
                onClick={() => update("crescimentoPctMensal", Math.round(crescimento12 * 10000) / 100)}
                className="text-xs bg-blue-700 hover:bg-blue-800 text-white px-2 py-1 rounded shrink-0"
                title="Usar como critério da projeção anual (Seção 10)"
              >
                Usar na projeção
              </button>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
}
