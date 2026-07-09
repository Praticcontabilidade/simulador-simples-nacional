import { Section, Toggle, InputRow, InputMoney, ResultRow, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { parametros } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoFuncionarios({ state, resultado, update }: Props) {
  return (
    <Section number={7} title="Funcionários CLT">
      <Toggle
        label="A empresa possui funcionários registrados (CLT)?"
        checked={state.temFuncionarios}
        onChange={(v) => update("temFuncionarios", v)}
      />
      {state.temFuncionarios && (
        <>
          <InputRow label="Quantidade de funcionários">
            <input
              type="number"
              min={0}
              step={1}
              value={state.qtdFuncionarios || ""}
              placeholder="0"
              onChange={(e) => update("qtdFuncionarios", parseInt(e.target.value) || 0)}
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </InputRow>
          <InputRow label="Folha de pagamento bruta total (R$)">
            <InputMoney
              value={state.folhaPagamento}
              onChange={(v) => update("folhaPagamento", v)}
            />
          </InputRow>
          <div className="space-y-1 mt-1">
            <ResultRow
              label={`FGTS (${(parametros.fgts * 100).toFixed(0)}%)`}
              value={fmt(resultado.fgts)}
            />
            {state.anexo === "IV" && (
              <>
                <ResultRow
                  label={`CPP Patronal (${(parametros.cppPatronal * 100).toFixed(0)}%) — Anexo IV`}
                  value={fmt(resultado.cppPatronalFolha)}
                />
                <ResultRow
                  label={`RAT + Outras Entidades (${((parametros.rat + parametros.outrasEntidades) * 100).toFixed(1)}%) — Anexo IV`}
                  value={fmt(resultado.ratOutrasEntidades)}
                />
              </>
            )}
            <ResultRow label="Total de encargos sobre funcionários" value={fmt(resultado.totalEncargosFunc)} highlight />
          </div>
        </>
      )}
    </Section>
  );
}
