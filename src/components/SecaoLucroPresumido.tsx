import type { ReactNode } from "react";
import { parametrosLP, atividadeIncideICMS, atividadeIncideISS, type AtividadeLP } from "../lib/calculosLucroPresumido";
import type { StateLP } from "../hooks/useSimuladorLP";
import type { ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";
import type { SimuladorState } from "../hooks/useSimulador";
import { fmt, fmtPct } from "./ui";

function LPSectionHeader({ title }: { title: string }) {
  return (
    <div className="bg-purple-900 text-white px-4 py-2 rounded-t-lg flex items-center gap-2">
      <span className="font-semibold text-sm uppercase tracking-wide">{title}</span>
    </div>
  );
}

function LPSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-purple-200 shadow-sm overflow-hidden mb-4">
      <LPSectionHeader title={title} />
      <div className="p-4 bg-white space-y-3">{children}</div>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-3 py-1.5 rounded text-sm ${highlight ? "bg-green-100 font-semibold" : ""}`}>
      <span className="text-gray-700">{label}</span>
      <span className={`font-mono ${highlight ? "text-green-800" : "text-gray-900"}`}>{value}</span>
    </div>
  );
}

interface Props {
  stateLP: StateLP;
  simState: SimuladorState;
  resultado: ResultadoLucroPresumido;
  updateLP: <K extends keyof StateLP>(key: K, value: StateLP[K]) => void;
}

export function SecaoLucroPresumido({ stateLP, simState, resultado, updateLP }: Props) {
  const incideICMS = atividadeIncideICMS(stateLP.atividade);
  const incideISS = atividadeIncideISS(stateLP.atividade);
  const { impostos } = resultado;

  return (
    <LPSection title="Comparativo: Lucro Presumido">
      {/* Inputs específicos LP */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
          <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">Tipo de atividade</label>
          <select
            value={stateLP.atividade}
            onChange={(e) => {
              const nova = e.target.value as AtividadeLP;
              updateLP("atividade", nova);
              // ISS padrão de 5% ao mudar para atividade de serviços (editável)
              if (atividadeIncideISS(nova) && stateLP.aliquotaISSPct === 0) {
                updateLP("aliquotaISSPct", 5);
              }
            }}
            className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-purple-400"
          >
            {Object.entries(parametrosLP.atividades).map(([key, atv]) => (
              <option key={key} value={key}>{atv.label}</option>
            ))}
          </select>
        </div>

        {incideICMS && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">
              Alíquota de ICMS (%)
              <span className="block text-xs text-gray-400 font-normal">Conforme seu estado</span>
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.1}
              value={stateLP.aliquotaICMSPct || ""}
              placeholder="0"
              onChange={(e) => updateLP("aliquotaICMSPct", parseFloat(e.target.value) || 0)}
              className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
        )}

        {incideISS && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">
              Alíquota de ISS (%)
              <span className="block text-xs text-gray-400 font-normal">Varia por município (2% a 5%)</span>
            </label>
            <input
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={stateLP.aliquotaISSPct || ""}
              placeholder="0"
              onChange={(e) => updateLP("aliquotaISSPct", parseFloat(e.target.value) || 0)}
              className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
        )}

        {/* Dados reaproveitados do Simples */}
        <div className="bg-purple-50 border border-purple-100 rounded px-3 py-2 text-xs text-purple-700 space-y-0.5">
          <p className="font-semibold">Dados reaproveitados do Simples Nacional:</p>
          <p>• Faturamento do mês: <span className="font-mono">{fmt(simState.faturamentoMes)}</span></p>
          {simState.pagaProLabore && (
            <p>• Pró-labore ({simState.socios.filter((s) => s > 0).length} sócio(s)): <span className="font-mono">{fmt(simState.socios.reduce((a, b) => a + (b > 0 ? b : 0), 0))}</span></p>
          )}
          {simState.temFuncionarios && <p>• Folha de funcionários: <span className="font-mono">{fmt(simState.folhaPagamento)}</span></p>}
        </div>
      </div>

      {/* Tabela de impostos */}
      <div className="mt-2">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Tributos sobre o faturamento</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-3 py-1.5 font-semibold text-gray-700">Tributo</th>
                <th className="text-right px-3 py-1.5 font-semibold text-gray-700">Base / %</th>
                <th className="text-right px-3 py-1.5 font-semibold text-gray-700">Valor (R$)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">IRPJ</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">
                  base {fmt(impostos.basePresuncaoIRPJ)}
                  {impostos.irpjAdicional > 0 && <span className="text-orange-500"> +adic.</span>}
                </td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.irpj)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">CSLL</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">base {fmt(impostos.basePresuncaoCSLL)}</td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.csll)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">PIS (0,65% cumulativo)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">fat. bruto</td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.pis)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">COFINS (3% cumulativo)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">fat. bruto</td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.cofins)}</td>
              </tr>
              {incideICMS && (
                <tr className="border-t border-gray-100">
                  <td className="px-3 py-1">ICMS ({stateLP.aliquotaICMSPct}%)</td>
                  <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">fat. bruto</td>
                  <td className="text-right px-3 py-1 font-mono">{fmt(impostos.icms)}</td>
                </tr>
              )}
              {incideISS && (
                <tr className="border-t border-gray-100">
                  <td className="px-3 py-1">ISS ({stateLP.aliquotaISSPct}%)</td>
                  <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">fat. bruto</td>
                  <td className="text-right px-3 py-1 font-mono">{fmt(impostos.iss)}</td>
                </tr>
              )}
              <tr className="border-t-2 border-gray-300 bg-green-50 font-semibold">
                <td className="px-3 py-1.5" colSpan={2}>Total de tributos sobre o faturamento</td>
                <td className="text-right px-3 py-1.5 font-mono text-green-800">{fmt(impostos.totalImpostos)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Resumo LP */}
      <div className="space-y-1 mt-1">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Resumo — Custo Total no Mês (Lucro Presumido)</p>
        <Row label="Tributos sobre o faturamento" value={fmt(impostos.totalImpostos)} />
        {simState.pagaProLabore && resultado.cppPatronalProLabore > 0 && (
          <Row label="+ CPP Patronal sobre pró-labore (20% — sempre no LP)" value={fmt(resultado.cppPatronalProLabore)} />
        )}
        {simState.temFuncionarios && resultado.totalEncargosFunc > 0 && (
          <>
            <Row label="+ FGTS (8% sobre a folha)" value={fmt(resultado.fgts)} />
            <Row label="+ CPP Patronal sobre a folha (20% — sempre no LP)" value={fmt(resultado.cppPatronalFolha)} />
            <Row label="+ RAT + Outras Entidades/Sistema S sobre a folha" value={fmt(resultado.ratOutrasEntidades)} />
          </>
        )}
        <div className="border-t border-gray-300 pt-1" />
        <Row label="TOTAL de tributos e encargos no mês" value={fmt(resultado.totalTributosEncargos)} highlight />
        <Row
          label="Carga tributária efetiva"
          value={simState.faturamentoMes > 0 ? fmtPct(resultado.cargaTributariaEfetiva) : "—"}
          highlight
        />
        {simState.pagaProLabore && (
          <Row label="Pró-labore líquido do sócio (referência)" value={fmt(resultado.prolaboreLiquido)} />
        )}
      </div>

      {impostos.irpjAdicional > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded px-3 py-2 text-xs text-orange-700">
          ⚠️ <strong>Adicional de IRPJ (10%)</strong> incidiu: base de presunção ({fmt(impostos.basePresuncaoIRPJ)}) excedeu o limite mensal de R$ 20.000. Adicional: {fmt(impostos.irpjAdicional)}.
        </div>
      )}
    </LPSection>
  );
}
