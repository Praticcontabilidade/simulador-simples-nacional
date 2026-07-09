import { Section, Toggle, InputRow, InputMoney, ResultRow, CampoImportado, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { parametros } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  isImportado: (chave: string) => boolean;
}

export function SecaoFuncionarios({ state, resultado, update, isImportado }: Props) {
  return (
    <Section number={7} title="Funcionários CLT">
      <CampoImportado imported={isImportado("temFuncionarios")}>
        <Toggle
          label="A empresa possui funcionários registrados (CLT)?"
          checked={state.temFuncionarios}
          onChange={(v) => update("temFuncionarios", v)}
        />
      </CampoImportado>
      {state.temFuncionarios && (
        <>
          <InputRow label="Quantidade de funcionários">
            <CampoImportado imported={isImportado("qtdFuncionarios")}>
              <input
                type="number"
                min={0}
                step={1}
                value={state.qtdFuncionarios || ""}
                placeholder="0"
                onChange={(e) => update("qtdFuncionarios", parseInt(e.target.value) || 0)}
                className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </CampoImportado>
          </InputRow>
          <InputRow label="Folha de pagamento bruta total (R$)">
            <CampoImportado imported={isImportado("folhaPagamento")}>
              <InputMoney
                value={state.folhaPagamento}
                onChange={(v) => update("folhaPagamento", v)}
              />
            </CampoImportado>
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
