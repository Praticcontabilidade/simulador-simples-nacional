import { ArrowLeft, Printer } from "lucide-react";
import { fmt, fmtPct } from "./ui";
import type { ResultadoCalculo } from "../lib/calculos";
import type { ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";
import type { SimuladorState } from "../hooks/useSimulador";
import { parametrosLP } from "../lib/calculosLucroPresumido";
import type { StateLP } from "../hooks/useSimuladorLP";

interface Props {
  state: SimuladorState;
  stateLP: StateLP;
  resultadoSN: ResultadoCalculo;
  resultadoLP: ResultadoLucroPresumido;
  onVoltar: () => void;
}

function fmtCompetencia(mesReferencia: string): string {
  if (!mesReferencia) return "";
  const [ano, mes] = mesReferencia.split("-").map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export function ModoApresentacao({ state, stateLP, resultadoSN, resultadoLP, onVoltar }: Props) {
  const snMenor = resultadoSN.totalTributosEncargos <= resultadoLP.totalTributosEncargos;
  const economia = Math.abs(resultadoSN.totalTributosEncargos - resultadoLP.totalTributosEncargos);

  return (
    <div className="min-h-screen bg-white">
      {/* Barra de ações — some na impressão */}
      <div className="print:hidden bg-gray-100 border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <button
          onClick={onVoltar}
          className="flex items-center gap-1.5 text-sm text-gray-700 hover:text-gray-900 border border-gray-300 bg-white px-3 py-1.5 rounded-lg"
        >
          <ArrowLeft size={16} />
          Voltar ao simulador
        </button>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold px-4 py-1.5 rounded-lg"
        >
          <Printer size={16} />
          Imprimir / Salvar em PDF
        </button>
      </div>

      {/* Relatório */}
      <div className="max-w-3xl mx-auto px-8 py-10 print:py-4">
        {/* Cabeçalho minimalista */}
        <header className="border-b-2 border-blue-900 pb-4 mb-8">
          <p className="text-blue-900 font-bold text-lg tracking-widest uppercase">PRATIC Contabilidade</p>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">Análise Comparativa de Regimes Tributários</h1>
          <div className="flex flex-wrap gap-x-8 gap-y-1 mt-3 text-sm text-gray-600">
            {state.nomeEmpresa && (
              <p><span className="text-gray-400">Empresa:</span> <strong>{state.nomeEmpresa}</strong></p>
            )}
            <p><span className="text-gray-400">Competência:</span> <strong className="capitalize">{fmtCompetencia(state.mesReferencia)}</strong></p>
            <p><span className="text-gray-400">Emitido em:</span> {new Date().toLocaleDateString("pt-BR")}</p>
          </div>
        </header>

        {/* Dados-base */}
        <section className="mb-8">
          <h2 className="text-sm font-bold text-blue-900 uppercase tracking-wide border-b border-gray-200 pb-1 mb-3">Dados da Simulação</h2>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-sm">
            <p className="flex justify-between"><span className="text-gray-500">Anexo do Simples</span> <strong>Anexo {state.anexo}</strong></p>
            <p className="flex justify-between"><span className="text-gray-500">Faturamento do mês</span> <strong className="font-mono">{fmt(state.faturamentoMes)}</strong></p>
            <p className="flex justify-between"><span className="text-gray-500">RBT12 considerado</span> <strong className="font-mono">{fmt(resultadoSN.rbt12Considerado)}</strong></p>
            <p className="flex justify-between"><span className="text-gray-500">Alíquota efetiva (SN)</span> <strong className="font-mono">{fmtPct(resultadoSN.aliquotaEfetiva)}</strong></p>
            {state.pagaProLabore && (
              <p className="flex justify-between"><span className="text-gray-500">Pró-labore ({state.socios.filter((s) => s > 0).length} sócio(s))</span> <strong className="font-mono">{fmt(resultadoSN.prolaboreTotal)}</strong></p>
            )}
            {state.temFuncionarios && (
              <p className="flex justify-between"><span className="text-gray-500">Folha ({state.qtdFuncionarios} func.)</span> <strong className="font-mono">{fmt(state.folhaPagamento)}</strong></p>
            )}
            <p className="flex justify-between"><span className="text-gray-500">Atividade (Lucro Presumido)</span> <strong className="text-right text-xs">{parametrosLP.atividades[stateLP.atividade].label.split("(")[0].trim()}</strong></p>
          </div>
        </section>

        {/* Comparativo principal */}
        <section className="mb-8">
          <h2 className="text-sm font-bold text-blue-900 uppercase tracking-wide border-b border-gray-200 pb-1 mb-3">Comparativo — Custo Tributário no Mês</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className={`rounded-lg border-2 p-4 ${snMenor ? "border-green-600" : "border-gray-200"}`}>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Simples Nacional {snMenor && "✓"}</p>
              <p className="text-2xl font-bold font-mono text-gray-900">{fmt(resultadoSN.totalTributosEncargos)}</p>
              <p className="text-sm text-gray-500 mt-1">Carga efetiva: <strong className="font-mono">{state.faturamentoMes > 0 ? fmtPct(resultadoSN.cargaTributariaEfetiva) : "—"}</strong></p>
            </div>
            <div className={`rounded-lg border-2 p-4 ${!snMenor ? "border-green-600" : "border-gray-200"}`}>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Lucro Presumido {!snMenor && "✓"}</p>
              <p className="text-2xl font-bold font-mono text-gray-900">{fmt(resultadoLP.totalTributosEncargos)}</p>
              <p className="text-sm text-gray-500 mt-1">Carga efetiva: <strong className="font-mono">{state.faturamentoMes > 0 ? fmtPct(resultadoLP.cargaTributariaEfetiva) : "—"}</strong></p>
            </div>
          </div>
          {state.faturamentoMes > 0 && (
            <p className="mt-4 text-center text-sm bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              O regime mais vantajoso neste mês é o <strong>{snMenor ? "Simples Nacional" : "Lucro Presumido"}</strong>,
              com economia de <strong className="font-mono">{fmt(economia)}</strong> em relação ao outro regime.
            </p>
          )}
        </section>

        {/* Detalhamento */}
        <section className="mb-8">
          <h2 className="text-sm font-bold text-blue-900 uppercase tracking-wide border-b border-gray-200 pb-1 mb-3">Detalhamento</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-300 text-xs text-gray-500">
                <th className="text-left py-1.5 font-semibold"></th>
                <th className="text-right py-1.5 font-semibold">Simples Nacional</th>
                <th className="text-right py-1.5 font-semibold">Lucro Presumido</th>
              </tr>
            </thead>
            <tbody className="font-mono text-xs">
              <tr className="border-b border-gray-100">
                <td className="py-1.5 font-sans text-gray-600">Tributos sobre faturamento</td>
                <td className="text-right">{fmt(resultadoSN.dasAjustado)}</td>
                <td className="text-right">{fmt(resultadoLP.impostos.totalImpostos)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-1.5 font-sans text-gray-600">CPP patronal s/ pró-labore</td>
                <td className="text-right">{fmt(resultadoSN.cppPatronalProLabore)}</td>
                <td className="text-right">{fmt(resultadoLP.cppPatronalProLabore)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-1.5 font-sans text-gray-600">Encargos s/ funcionários</td>
                <td className="text-right">{fmt(resultadoSN.totalEncargosFunc)}</td>
                <td className="text-right">{fmt(resultadoLP.totalEncargosFunc)}</td>
              </tr>
              <tr className="border-t-2 border-gray-400 font-bold text-sm">
                <td className="py-2 font-sans">TOTAL</td>
                <td className="text-right">{fmt(resultadoSN.totalTributosEncargos)}</td>
                <td className="text-right">{fmt(resultadoLP.totalTributosEncargos)}</td>
              </tr>
              {state.pagaProLabore && (
                <tr className="text-gray-500">
                  <td className="py-1.5 font-sans">Pró-labore líquido (referência)</td>
                  <td className="text-right">{fmt(resultadoSN.prolaboreLiquido)}</td>
                  <td className="text-right">{fmt(resultadoLP.prolaboreLiquido)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* Rodapé */}
        <footer className="border-t border-gray-200 pt-4 mt-10 text-xs text-gray-400 leading-relaxed">
          <p>
            Esta análise considera apenas o mês de referência informado. A decisão entre regimes deve considerar
            a média anual de faturamento, sazonalidade, limites de receita (R$ 4,8 mi/ano no Simples; R$ 78 mi/ano
            no Lucro Presumido), obrigações acessórias e a apuração trimestral oficial de IRPJ/CSLL no Lucro Presumido.
          </p>
          <p className="mt-2 font-semibold text-gray-500">
            Ferramenta de simulação tributária, desenvolvida pela PRATIC Contabilidade
          </p>
        </footer>
      </div>
    </div>
  );
}
