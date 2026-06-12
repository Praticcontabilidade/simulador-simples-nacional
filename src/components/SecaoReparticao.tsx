import { Section, fmt, fmtPct } from "./ui";
import type { ResultadoCalculo, FaixaTabela } from "../lib/calculos";

interface Props {
  resultado: ResultadoCalculo;
}

type TributoKey = keyof Omit<FaixaTabela, "faixa" | "de" | "ate" | "aliquotaNominal" | "parcelaDeduzir">;

const TRIBUTOS: { key: TributoKey; label: string }[] = [
  { key: "irpj", label: "IRPJ" },
  { key: "csll", label: "CSLL" },
  { key: "cofins", label: "COFINS" },
  { key: "pis", label: "PIS/Pasep" },
  { key: "cpp", label: "CPP" },
  { key: "icms", label: "ICMS" },
  { key: "iss", label: "ISS" },
  { key: "ipi", label: "IPI" },
];

export function SecaoReparticao({ resultado }: Props) {
  const { reparticao, faixaEnquadrada, dasBruto } = resultado;
  return (
    <Section number={6} title="Repartição dos Tributos dentro do DAS">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-100">
              <th className="text-left px-3 py-1.5 font-semibold text-gray-700">Tributo</th>
              <th className="text-right px-3 py-1.5 font-semibold text-gray-700">% na Faixa</th>
              <th className="text-right px-3 py-1.5 font-semibold text-gray-700">Valor (R$)</th>
            </tr>
          </thead>
          <tbody>
            {TRIBUTOS.map(({ key, label }) => (
              <tr key={key} className="border-t border-gray-100">
                <td className="px-3 py-1">{label}</td>
                <td className="text-right px-3 py-1 font-mono text-gray-600">
                  {faixaEnquadrada ? fmtPct(faixaEnquadrada[key]) : "—"}
                </td>
                <td className="text-right px-3 py-1 font-mono">{fmt(reparticao[key])}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-gray-300 bg-green-50 font-semibold">
              <td className="px-3 py-1.5">Total (verificação)</td>
              <td className="text-right px-3 py-1.5 font-mono text-green-800">
                {faixaEnquadrada
                  ? fmtPct(
                      (faixaEnquadrada.irpj + faixaEnquadrada.csll + faixaEnquadrada.cofins +
                        faixaEnquadrada.pis + faixaEnquadrada.cpp + faixaEnquadrada.icms +
                        faixaEnquadrada.iss + faixaEnquadrada.ipi)
                    )
                  : "—"}
              </td>
              <td className="text-right px-3 py-1.5 font-mono text-green-800">{fmt(reparticao.total)}</td>
            </tr>
            <tr className="border-t border-gray-200 bg-blue-50">
              <td className="px-3 py-1 text-gray-600 text-xs" colSpan={2}>DAS bruto (referência)</td>
              <td className="text-right px-3 py-1 font-mono text-blue-800 font-semibold">{fmt(dasBruto)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  );
}
