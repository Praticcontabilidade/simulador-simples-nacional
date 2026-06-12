import { Section, ResultRow, fmt, fmtPct } from "./ui";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  resultado: ResultadoCalculo;
  faturamentoMes: number;
}

export function SecaoResumo({ resultado, faturamentoMes }: Props) {
  return (
    <Section number={10} title="Resumo — Custo Tributário Total no Mês">
      <div className="space-y-1">
        <ResultRow label="DAS a recolher (ajustado)" value={fmt(resultado.dasAjustado)} />
        {resultado.cppPatronalProLabore > 0 && (
          <ResultRow label="+ CPP Patronal sobre pró-labore" value={fmt(resultado.cppPatronalProLabore)} />
        )}
        {resultado.totalEncargosFunc > 0 && (
          <ResultRow label="+ Total de encargos sobre funcionários" value={fmt(resultado.totalEncargosFunc)} />
        )}
        <div className="border-t border-gray-300 pt-1 mt-1" />
        <ResultRow
          label="TOTAL de tributos e encargos no mês"
          value={fmt(resultado.totalTributosEncargos)}
          highlight
        />
        <ResultRow
          label="Carga tributária efetiva sobre o faturamento do mês"
          value={faturamentoMes > 0 ? fmtPct(resultado.cargaTributariaEfetiva) : "—"}
          highlight
        />
        {resultado.prolaboreLiquido > 0 && (
          <ResultRow
            label="Pró-labore líquido do sócio (referência)"
            value={fmt(resultado.prolaboreLiquido)}
            bold
          />
        )}
      </div>
    </Section>
  );
}
