import { Section, InputRow, InputMoney, fmtPct } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoFatorR({ state, resultado, update }: Props) {
  return (
    <Section number={5} title="Fator R (referência informativa)">
      <p className="text-xs text-gray-500">
        Usado para determinar se a empresa de serviços deve ser tributada pelo Anexo III ou V. Não altera o anexo selecionado acima.
      </p>
      <InputRow label="Folha de pagamento + pró-labore (últimos 12 meses)" hint="Soma acumulada para cálculo do Fator R">
        <InputMoney
          value={state.folhaProLabore12}
          onChange={(v) => update("folhaProLabore12", v)}
        />
      </InputRow>
      <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 text-sm space-y-1">
        <div>
          <span className="text-gray-600">Fator R calculado: </span>
          <span className="font-mono font-semibold text-blue-800">{fmtPct(resultado.fatorR)}</span>
        </div>
        <div>
          <span className="text-gray-600">Enquadramento sugerido: </span>
          <span className="font-semibold text-blue-900">{resultado.enquadramentoFatorR}</span>
        </div>
      </div>
    </Section>
  );
}
