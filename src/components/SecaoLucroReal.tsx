import type { ReactNode } from "react";
import { atividadeIncideICMS, atividadeIncideISS } from "../lib/calculosLucroPresumido";
import { parametrosLR, type ResultadoLucroReal } from "../lib/calculosLucroReal";
import type { StateLR } from "../hooks/useSimuladorLR";
import type { StateLP } from "../hooks/useSimuladorLP";
import type { SimuladorState } from "../hooks/useSimulador";
import { fmt, fmtPct, InputMoney } from "./ui";

function LRSectionHeader({ title }: { title: string }) {
  return (
    <div className="bg-indigo-900 text-white px-4 py-2 rounded-t-lg flex items-center gap-2">
      <span className="font-semibold text-sm uppercase tracking-wide">{title}</span>
    </div>
  );
}

function LRSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-indigo-200 shadow-sm overflow-hidden mb-4">
      <LRSectionHeader title={title} />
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
  stateLR: StateLR;
  stateLP: StateLP;
  simState: SimuladorState;
  resultado: ResultadoLucroReal;
  updateLR: <K extends keyof StateLR>(key: K, value: StateLR[K]) => void;
  /** Mesma alíquota do bloco do Lucro Presumido: editável aqui também. */
  updateLP: <K extends keyof StateLP>(key: K, value: StateLP[K]) => void;
}

const pctPis = (parametrosLR.pisNaoCumulativo * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
const pctCofins = (parametrosLR.cofinsNaoCumulativo * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1 });

export function SecaoLucroReal({ stateLR, stateLP, simState, resultado, updateLR, updateLP }: Props) {
  const incideICMS = atividadeIncideICMS(stateLP.atividade);
  const incideISS = atividadeIncideISS(stateLP.atividade);
  const { impostos } = resultado;

  return (
    <LRSection title="Comparativo: Lucro Real">
      {/* Input específico do Lucro Real */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
          <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0 sm:pt-1.5">
            Despesas dedutíveis no mês (R$)
            <span className="block text-xs text-gray-400 font-normal">
              Estimativa simplificada — o Lucro Real depende de apuração contábil completa
            </span>
          </label>
          <div className="flex-1">
            <InputMoney
              value={stateLR.despesasDedutiveisMes}
              onChange={(v) => updateLR("despesasDedutiveisMes", v)}
            />
          </div>
        </div>

        {incideICMS && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">
              Alíquota de ICMS (%)
              <span className="block text-xs text-gray-400 font-normal">
                Mesma alíquota do Lucro Presumido — alterar aqui altera nos dois regimes
              </span>
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.1}
              value={stateLP.aliquotaICMSPct || ""}
              placeholder="0"
              onChange={(e) => updateLP("aliquotaICMSPct", parseFloat(e.target.value) || 0)}
              className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
        )}

        <div className="bg-indigo-50 border border-indigo-100 rounded px-3 py-2 text-xs text-indigo-700 leading-relaxed">
          Este valor é usado de duas formas: como <strong>despesa dedutível</strong> para apurar o lucro
          (base de IRPJ e CSLL) e como base de um <strong>crédito simplificado</strong> de PIS/COFINS, às
          mesmas alíquotas de {pctPis}% e {pctCofins}%. Na apuração real, nem toda despesa dedutível para
          IRPJ/CSLL gera crédito de PIS/COFINS, e o valor correto sai da escrituração contábil e fiscal do mês.
        </div>

        {/* Dados reaproveitados do Simples */}
        <div className="bg-indigo-50 border border-indigo-100 rounded px-3 py-2 text-xs text-indigo-700 space-y-0.5">
          <p className="font-semibold">Dados reaproveitados do Simples Nacional:</p>
          <p>• Faturamento do mês: <span className="font-mono">{fmt(simState.faturamentoMes)}</span></p>
          {simState.pagaProLabore && (
            <p>• Pró-labore ({simState.socios.filter((s) => s > 0).length} sócio(s)): <span className="font-mono">{fmt(simState.socios.reduce((a, b) => a + (b > 0 ? b : 0), 0))}</span></p>
          )}
          {simState.temFuncionarios && <p>• Folha de funcionários: <span className="font-mono">{fmt(simState.folhaPagamento)}</span></p>}
          {incideISS && <p>• Alíquota de ISS do Lucro Presumido: <span className="font-mono">{stateLP.aliquotaISSPct}%</span></p>}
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
                <td className="px-3 py-1">IRPJ (15%)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">
                  lucro {fmt(impostos.lucroReal)}
                  {impostos.irpjAdicional > 0 && <span className="text-orange-500"> +adic.</span>}
                </td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.irpj)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">CSLL (9%)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">lucro {fmt(impostos.lucroReal)}</td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.csll)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">PIS ({pctPis}% não cumulativo)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">
                  {fmt(impostos.pisDebito)} − créd. {fmt(impostos.pisCredito)}
                </td>
                <td className="text-right px-3 py-1 font-mono">{fmt(impostos.pis)}</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-3 py-1">COFINS ({pctCofins}% não cumulativo)</td>
                <td className="text-right px-3 py-1 font-mono text-gray-500 text-xs">
                  {fmt(impostos.cofinsDebito)} − créd. {fmt(impostos.cofinsCredito)}
                </td>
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

      {/* Resumo LR */}
      <div className="space-y-1 mt-1">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Resumo — Custo Total no Mês (Lucro Real)</p>
        <Row label="Tributos sobre o faturamento" value={fmt(impostos.totalImpostos)} />
        {simState.pagaProLabore && resultado.cppPatronalProLabore > 0 && (
          <Row label="+ CPP Patronal sobre pró-labore (20% — sempre no Lucro Real)" value={fmt(resultado.cppPatronalProLabore)} />
        )}
        {simState.temFuncionarios && resultado.totalEncargosFunc > 0 && (
          <>
            <Row label="+ FGTS (8% sobre a folha)" value={fmt(resultado.fgts)} />
            <Row label="+ CPP Patronal sobre a folha (20% — sempre no Lucro Real)" value={fmt(resultado.cppPatronalFolha)} />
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
          ⚠️ <strong>Adicional de IRPJ (10%)</strong> incidiu: o lucro real apurado ({fmt(impostos.lucroReal)}) excedeu o limite mensal de R$ 20.000. Adicional: {fmt(impostos.irpjAdicional)}.
        </div>
      )}

      {impostos.prejuizoFiscal > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 text-xs text-blue-700">
          ℹ️ <strong>Prejuízo fiscal no mês</strong> de {fmt(impostos.prejuizoFiscal)}: IRPJ e CSLL ficam zerados. Na apuração real, o prejuízo é compensável nos períodos seguintes, limitado a 30% do lucro líquido ajustado.
        </div>
      )}
    </LRSection>
  );
}
