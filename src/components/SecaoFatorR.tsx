import { Section, InputRow, InputMoney, Toggle, fmt, fmtPct } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { SimulacaoProLabore } from "./SimulacaoProLabore";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  numero: number;
}

export function SecaoFatorR({ state, resultado, update, numero }: Props) {
  return (
    <Section number={numero} title="Fator R (referência informativa)">
      <p className="text-xs text-gray-500">
        Usado para determinar se a empresa de serviços deve ser tributada pelo Anexo III ou V. Não altera o anexo selecionado acima.
      </p>

      <Toggle
        label="Calcular automaticamente a partir do pró-labore e da folha (seções anteriores)"
        checked={state.fatorRAuto}
        onChange={(v) => update("fatorRAuto", v)}
      />

      {state.fatorRAuto ? (
        <div className="bg-gray-50 border border-gray-200 rounded px-3 py-2 text-sm">
          <span className="text-gray-600">Folha + pró-labore (12 meses, calculado): </span>
          <span className="font-mono font-semibold text-gray-800">{fmt(resultado.folhaProLabore12Considerada)}</span>
          <p className="text-xs text-gray-400 mt-0.5">
            = (pró-labore mensal + folha mensal) × {resultado.mesesAtividade} meses em atividade.
            Desative o cálculo automático acima para informar outro valor.
          </p>
        </div>
      ) : (
        <InputRow label="Folha de pagamento + pró-labore (últimos 12 meses)" hint="Soma acumulada para cálculo do Fator R">
          <InputMoney
            value={state.folhaProLabore12}
            onChange={(v) => update("folhaProLabore12", v)}
          />
        </InputRow>
      )}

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

      <SimulacaoProLabore state={state} resultado={resultado} />
    </Section>
  );
}
