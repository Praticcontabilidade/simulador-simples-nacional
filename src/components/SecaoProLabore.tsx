import { Plus, Trash2 } from "lucide-react";
import { Section, Toggle, InputMoney, ResultRow, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { parametros } from "../lib/calculos";
import { parametrosIRRF } from "../lib/irrf";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  updateSocio: (index: number, value: number) => void;
  adicionarSocio: () => void;
  removerSocio: (index: number) => void;
}

/** "2026-01" -> "janeiro de 2026" */
const vigenciaIRRF = (() => {
  const [ano, mes] = parametrosIRRF.vigencia.split("-").map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
})();

export function SecaoProLabore({ state, resultado, update, updateSocio, adicionarSocio, removerSocio }: Props) {
  return (
    <Section number={6} title="Pró-Labore do(s) Sócio(s)">
      <Toggle
        label="A empresa paga pró-labore ao(s) sócio(s)?"
        checked={state.pagaProLabore}
        onChange={(v) => update("pagaProLabore", v)}
      />
      {state.pagaProLabore && (
        <>
          <p className="text-xs text-gray-400">
            Piso: {fmt(parametros.salarioMinimo)} | Teto INSS: {fmt(parametros.tetoINSS)} — o INSS
            (11%) e o IRRF são calculados individualmente para cada sócio. IRRF pela tabela
            progressiva de {vigenciaIRRF}, com a redução da Lei 15.270/2025 (zero até R$ 5.000,00).
          </p>

          <div className="space-y-2">
            {state.socios.map((valor, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-sm text-gray-600 w-16 shrink-0">Sócio {i + 1}</span>
                <div className="flex-1">
                  <InputMoney value={valor} onChange={(v) => updateSocio(i, v)} />
                </div>
                <div className="text-xs text-gray-500 font-mono w-44 shrink-0 hidden sm:block leading-tight">
                  <div>INSS: {fmt(resultado.inssPorSocio[i] ?? 0)}</div>
                  <div>IRRF: {fmt(resultado.irrfPorSocio[i] ?? 0)}</div>
                </div>
                {state.socios.length > 1 && (
                  <button
                    onClick={() => removerSocio(i)}
                    title="Remover sócio"
                    className="text-red-400 hover:text-red-600 p-1"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={adicionarSocio}
            className="flex items-center gap-1.5 text-sm text-blue-700 hover:text-blue-900 border border-blue-200 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors"
          >
            <Plus size={15} />
            Adicionar sócio
          </button>

          <div className="space-y-1 mt-1">
            <ResultRow label="Pró-labore total" value={fmt(resultado.prolaboreTotal)} />
            <ResultRow
              label={`INSS dos sócios (${(parametros.aliquotaINSSSocio * 100).toFixed(0)}%)`}
              value={fmt(resultado.inssDoSocio)}
            />
            <ResultRow label="IRRF retido dos sócios (tabela progressiva)" value={fmt(resultado.irrfDoSocio)} />
            {state.anexo === "IV" && (
              <ResultRow
                label={`CPP Patronal sobre pró-labore (${(parametros.cppPatronal * 100).toFixed(0)}%) — Anexo IV`}
                value={fmt(resultado.cppPatronalProLabore)}
              />
            )}
            <ResultRow label="Pró-labore líquido (todos os sócios)" value={fmt(resultado.prolaboreLiquido)} highlight />
          </div>
        </>
      )}
    </Section>
  );
}
