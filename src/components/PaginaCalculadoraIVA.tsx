import { useMemo, useState } from "react";
import { ArrowLeft, Calculator } from "lucide-react";
import { Section, InputRow, InputMoney, ResultRow, Toggle, fmt, fmtPct } from "./ui";
import {
  calcularOperacaoIVA,
  REGIMES_OPERACAO,
  type RegimeOperacao,
} from "../lib/calculosOperacaoIVA";
import type { ParametrosReforma } from "../lib/calculosReformaHibrido";

interface Props {
  parametros: ParametrosReforma;
  /** Total de despesas creditáveis do mês, vindo do simulador de créditos. */
  totalDespesasCreditaveis: number;
  /** Faturamento do mês de referência, do bloco 3 do simulador. */
  faturamentoMes: number;
  onVoltar: () => void;
}

export function PaginaCalculadoraIVA({
  parametros,
  totalDespesasCreditaveis,
  faturamentoMes,
  onVoltar,
}: Props) {
  const [valorOperacao, setValorOperacao] = useState(0);
  const [regime, setRegime] = useState<RegimeOperacao>("padrao");
  const [despesasAuto, setDespesasAuto] = useState(true);
  const [despesasManualPct, setDespesasManualPct] = useState(0);

  // Mesma lógica do simulador de créditos: despesas do mês ÷ faturamento do mês.
  const pctAutomatico =
    faturamentoMes > 0 ? Math.min(totalDespesasCreditaveis / faturamentoMes, 1) : 0;
  const temBaseAutomatica = faturamentoMes > 0 && totalDespesasCreditaveis > 0;

  const percentualDespesas = despesasAuto ? pctAutomatico : despesasManualPct / 100;

  const r = useMemo(
    () =>
      calcularOperacaoIVA({
        valorOperacao,
        regime,
        percentualDespesasCreditaveis: percentualDespesas,
        parametros,
      }),
    [valorOperacao, regime, percentualDespesas, parametros]
  );

  const infoRegime = REGIMES_OPERACAO[regime];

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Cabeçalho */}
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-4 shadow flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Calculator size={22} className="text-blue-300" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Calculadora IBS/CBS — Operação Única</h1>
              <p className="text-blue-300 text-sm mt-0.5">
                Informe os dados de uma operação e veja o cálculo do IBS/CBS, sem rodar a simulação completa
              </p>
            </div>
          </div>
          <button
            onClick={onVoltar}
            className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
            Voltar
          </button>
        </div>

        {/* Entrada */}
        <Section number={1} title="Dados da operação">
          <InputRow label="Valor da operação em R$ (sem impostos)" hint="Base de cálculo do IBS/CBS">
            <InputMoney value={valorOperacao} onChange={setValorOperacao} />
          </InputRow>

          <InputRow label="Regime da operação" hint={infoRegime.nota}>
            <select
              value={regime}
              onChange={(e) => setRegime(e.target.value as RegimeOperacao)}
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {Object.entries(REGIMES_OPERACAO).map(([key, info]) => (
                <option key={key} value={key}>{info.label}</option>
              ))}
            </select>
          </InputRow>

          <Toggle
            label="Calcular o % de despesas creditáveis automaticamente (simulador de créditos)"
            checked={despesasAuto}
            onChange={setDespesasAuto}
          />

          {despesasAuto ? (
            <div className="bg-gray-50 border border-gray-200 rounded px-3 py-2 text-sm">
              <span className="text-gray-600">% Despesas creditáveis (calculado automaticamente): </span>
              <span className="font-mono font-semibold text-gray-800">{fmtPct(pctAutomatico)}</span>
              {temBaseAutomatica ? (
                <p className="text-xs text-gray-400 mt-0.5">
                  = despesas creditáveis do mês ({fmt(totalDespesasCreditaveis)}) ÷ faturamento do mês
                  ({fmt(faturamentoMes)}). Desative o cálculo automático acima para informar outro percentual.
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-0.5">
                  Preencha as despesas no bloco “Simulador de Créditos” e o faturamento do mês na tela
                  principal para que este percentual seja calculado. Ou desative o cálculo automático
                  acima e informe o valor à mão.
                </p>
              )}
            </div>
          ) : (
            <InputRow label="% Despesas creditáveis" hint="Parcela da operação que gera crédito de IBS/CBS">
              <div className="relative w-full">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={despesasManualPct || ""}
                  placeholder="0"
                  onChange={(e) => setDespesasManualPct(parseFloat(e.target.value) || 0)}
                  className="w-full border border-gray-300 rounded pl-3 pr-7 py-1.5 text-sm bg-yellow-50 text-right focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
            </InputRow>
          )}
        </Section>

        {/* Apuração */}
        <Section number={2} title="Apuração do IBS/CBS">
          <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 text-xs text-blue-800">
            Alíquotas aplicadas: IBS {fmtPct(r.aliquotaIBS)} + CBS {fmtPct(r.aliquotaCBS)} ={" "}
            <strong>{fmtPct(r.aliquotaTotal)}</strong>
            {r.fatorRegime !== 1 && <> — regime {infoRegime.label.toLowerCase()}</>}. As alíquotas de
            referência vêm dos parâmetros do módulo Reforma.
          </div>

          <div className="space-y-1">
            <ResultRow label="Débito de CBS" value={fmt(r.debitoCBS)} />
            <ResultRow label="Débito de IBS" value={fmt(r.debitoIBS)} />
            <ResultRow label="Total de débitos" value={fmt(r.debitoTotal)} bold />
            <ResultRow
              label={`(−) Crédito a compensar (${fmtPct(percentualDespesas)} da operação)`}
              value={fmt(r.creditoACompensar)}
            />
            <div className="border-t border-gray-300 pt-1" />
            <ResultRow label="Valor a recolher" value={fmt(r.valorARecolher)} highlight />
          </div>
        </Section>

        {/* Composição da nota */}
        <Section number={3} title="Composição da nota fiscal">
          <div className="space-y-1">
            <ResultRow label="Valor da operação (base)" value={fmt(r.baseOperacao)} />
            <ResultRow label="(+) IBS/CBS a destacar" value={fmt(r.ibsCbsADestacar)} />
            <div className="border-t border-gray-300 pt-1" />
            <ResultRow label="Total da nota fiscal" value={fmt(r.totalNotaFiscal)} highlight />
          </div>
          <p className="text-xs text-gray-400">
            O destaque na nota é sempre o valor cheio dos débitos de IBS e CBS. O crédito não reduz o
            documento fiscal — ele é compensado na apuração do período, como mostrado acima.
          </p>
        </Section>
      </div>
    </div>
  );
}
