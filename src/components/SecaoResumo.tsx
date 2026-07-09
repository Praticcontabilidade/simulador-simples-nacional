import { Section, ResultRow, fmt, fmtPct } from "./ui";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  resultado: ResultadoCalculo;
  faturamentoMes: number;
  numero: number;
}

export function SecaoResumo({ resultado, faturamentoMes, numero }: Props) {
  const inssPatronalSistemaS =
    resultado.cppPatronalProLabore + resultado.cppPatronalFolha + resultado.ratOutrasEntidades;

  return (
    <Section number={numero} title="Resumo — Custo Tributário Total no Mês">
      {/* Detalhamento por imposto */}
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Detalhamento por tributo</p>
      <div className="space-y-1">
        <ResultRow label="DAS (Simples Nacional, ajustado)" value={fmt(resultado.dasAjustado)} />
        {inssPatronalSistemaS > 0 && (
          <ResultRow
            label="INSS Patronal + RAT/Sistema S (Anexo IV)"
            value={fmt(inssPatronalSistemaS)}
          />
        )}
        {resultado.fgts > 0 && <ResultRow label="FGTS (8% sobre a folha)" value={fmt(resultado.fgts)} />}
      </div>

      <div className="border-t border-gray-300 pt-1 mt-1" />
      <div className="space-y-1">
        <ResultRow
          label="TOTAL de tributos e encargos no mês (custo da empresa)"
          value={fmt(resultado.totalTributosEncargos)}
          highlight
        />
        <ResultRow
          label="Carga tributária efetiva sobre o faturamento do mês"
          value={faturamentoMes > 0 ? fmtPct(resultado.cargaTributariaEfetiva) : "—"}
          highlight
        />
      </div>

      {/* Retenções informativas */}
      {(resultado.inssDoSocio > 0 || resultado.inssFolhaFuncionarios > 0) && (
        <>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-2">
            Retenções (descontadas dos salários — não somam no custo da empresa)
          </p>
          <div className="space-y-1">
            {resultado.inssDoSocio > 0 && (
              <ResultRow label="INSS do sócio (11% sobre pró-labore)" value={fmt(resultado.inssDoSocio)} />
            )}
            {resultado.inssFolhaFuncionarios > 0 && (
              <ResultRow
                label="INSS dos funcionários (estimado pela tabela progressiva)"
                value={fmt(resultado.inssFolhaFuncionarios)}
              />
            )}
          </div>
        </>
      )}

      {resultado.prolaboreLiquido > 0 && (
        <div className="mt-1">
          <ResultRow
            label="Pró-labore líquido do sócio (referência)"
            value={fmt(resultado.prolaboreLiquido)}
            bold
          />
        </div>
      )}
    </Section>
  );
}
