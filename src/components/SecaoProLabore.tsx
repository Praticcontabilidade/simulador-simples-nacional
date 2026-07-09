import { Section, Toggle, InputRow, InputMoney, ResultRow, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { parametros } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoProLabore({ state, resultado, update }: Props) {
  return (
    <Section number={6} title="Pró-Labore do(s) Sócio(s)">
      <Toggle
        label="A empresa paga pró-labore ao(s) sócio(s)?"
        checked={state.pagaProLabore}
        onChange={(v) => update("pagaProLabore", v)}
      />
      {state.pagaProLabore && (
        <>
          <InputRow
            label="Valor mensal do pró-labore (R$)"
            hint={`Piso: ${fmt(parametros.salarioMinimo)} | Teto INSS: ${fmt(parametros.tetoINSS)}`}
          >
            <InputMoney value={state.prolabore} onChange={(v) => update("prolabore", v)} />
          </InputRow>
          <div className="space-y-1 mt-1">
            <ResultRow
              label={`INSS do sócio (${(parametros.aliquotaINSSSocio * 100).toFixed(0)}%)`}
              value={fmt(resultado.inssDoSocio)}
            />
            {state.anexo === "IV" && (
              <ResultRow
                label={`CPP Patronal sobre pró-labore (${(parametros.cppPatronal * 100).toFixed(0)}%) — Anexo IV`}
                value={fmt(resultado.cppPatronalProLabore)}
              />
            )}
            <ResultRow label="Pró-labore líquido do sócio" value={fmt(resultado.prolaboreLiquido)} highlight />
          </div>
        </>
      )}
    </Section>
  );
}
