import { Section, ResultRow, fmt, fmtPct } from "./ui";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  resultado: ResultadoCalculo;
}

export function SecaoEnquadramento({ resultado }: Props) {
  const { faixaEnquadrada, aliquotaEfetiva, dasBruto, rbt12Considerado } = resultado;
  return (
    <Section number={4} title="Enquadramento e Cálculo do DAS">
      {faixaEnquadrada ? (
        <>
          <ResultRow label="Faixa de enquadramento" value={`Faixa ${faixaEnquadrada.faixa}`} />
          <ResultRow
            label="Faixa (de / até)"
            value={`${fmt(faixaEnquadrada.de)} — ${fmt(faixaEnquadrada.ate)}`}
          />
          <ResultRow label="Alíquota nominal" value={fmtPct(faixaEnquadrada.aliquotaNominal)} />
          <ResultRow label="Parcela a deduzir" value={fmt(faixaEnquadrada.parcelaDeduzir)} />
          <ResultRow label="RBT12 considerado" value={fmt(rbt12Considerado)} />
          <ResultRow label="Alíquota efetiva" value={fmtPct(aliquotaEfetiva)} highlight />
          <ResultRow label="DAS bruto do mês" value={fmt(dasBruto)} highlight />
        </>
      ) : (
        <p className="text-sm text-gray-500">Informe o faturamento para calcular o enquadramento.</p>
      )}
    </Section>
  );
}
