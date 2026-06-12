import { Section, Toggle, ResultRow, fmt } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
}

export function SecaoRetencoes({ state, resultado, update }: Props) {
  return (
    <Section number={7} title="Retenções na Fonte e Substituição Tributária">
      <Toggle
        label="A empresa sofre retenção de PIS/COFINS na fonte?"
        checked={state.retencaoPisCofins}
        onChange={(v) => update("retencaoPisCofins", v)}
      />
      <Toggle
        label="A empresa está sujeita à Substituição Tributária de ICMS ou retenção de ISS?"
        checked={state.substituicaoIcmsIss}
        onChange={(v) => update("substituicaoIcmsIss", v)}
      />
      <div className="mt-2 space-y-1">
        {state.retencaoPisCofins && (
          <ResultRow label="Dedução PIS + COFINS" value={`− ${fmt(resultado.deducaoPisCofins)}`} />
        )}
        {state.substituicaoIcmsIss && (
          <ResultRow label="Dedução ICMS + ISS (ST)" value={`− ${fmt(resultado.deducaoIcmsIss)}`} />
        )}
        <ResultRow label="DAS a recolher (ajustado)" value={fmt(resultado.dasAjustado)} highlight />
      </div>
    </Section>
  );
}
