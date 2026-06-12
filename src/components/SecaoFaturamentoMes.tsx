import { Section, InputRow, InputMoney } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";

interface Props {
  state: SimuladorState;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoFaturamentoMes({ state, update }: Props) {
  return (
    <Section number={3} title="Faturamento do Mês de Referência">
      <p className="text-xs text-gray-500">
        Informe o faturamento bruto do mês sobre o qual o DAS será calculado.
      </p>
      <InputRow label="Faturamento do mês (R$)">
        <InputMoney
          value={state.faturamentoMes}
          onChange={(v) => update("faturamentoMes", v)}
        />
      </InputRow>
    </Section>
  );
}
