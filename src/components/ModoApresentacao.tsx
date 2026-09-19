import { useState, useMemo } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { fmt, fmtPct } from "./ui";
import { projetarAnual, parametros } from "../lib/calculos";
import type { ResultadoCalculo } from "../lib/calculos";
import type { ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";
import type { SimuladorState } from "../hooks/useSimulador";
import { parametrosLP, atividadeIncideICMS, atividadeIncideISS } from "../lib/calculosLucroPresumido";
import type { StateLP } from "../hooks/useSimuladorLP";

interface Props {
  state: SimuladorState;
  stateLP: StateLP;
  resultadoSN: ResultadoCalculo;
  resultadoLP: ResultadoLucroPresumido;
  onVoltar: () => void;
}

type SecaoId =
  | "dados"
  | "faturamento"
  | "enquadramento"
  | "folha"
  | "resumoSN"
  | "lucroPresumido"
  | "comparativo"
  | "projecao";

const SECOES: { id: SecaoId; label: string }[] = [
  { id: "dados", label: "Dados da simulação" },
  { id: "faturamento", label: "Faturamento 12 meses (RBT12)" },
  { id: "enquadramento", label: "Enquadramento e DAS" },
  { id: "folha", label: "Pró-labore e funcionários" },
  { id: "resumoSN", label: "Resumo Simples Nacional" },
  { id: "lucroPresumido", label: "Lucro Presumido (detalhado)" },
  { id: "comparativo", label: "Comparativo entre regimes" },
  { id: "projecao", label: "Projeção anual" },
];

function fmtCompetencia(mesReferencia: string): string {
  if (!mesReferencia) return "";
  const [ano, mes] = mesReferencia.split("-").map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function getLabelMes(mesReferencia: string, index: number): string {
  if (!mesReferencia) return `Mês ${index + 1}`;
  const [ano, mes] = mesReferencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 - 12 + index, 1);
  return d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
}

function TituloSecao({ children }: { children: string }) {
  return (
    <h2 className="text-sm font-bold text-blue-900 uppercase tracking-wide border-b border-gray-200 pb-1 mb-3">
      {children}
    </h2>
  );
}

export function ModoApresentacao({ state, stateLP, resultadoSN, resultadoLP, onVoltar }: Props) {
  const [ativas, setAtivas] = useState<Record<SecaoId, boolean>>({
    dados: true,
    faturamento: true,
    enquadramento: true,
    folha: true,
    resumoSN: true,
    lucroPresumido: true,
    comparativo: true,
    projecao: true,
  });

  // Estado proprio: marcar e desmarcar o resumo nao mexe nas secoes tecnicas,
  // entao desmarcar restaura exatamente a selecao anterior.
  const [resumoSimplificado, setResumoSimplificado] = useState(false);

  const snMenor = resultadoSN.totalTributosEncargos <= resultadoLP.totalTributosEncargos;
  const economia = Math.abs(resultadoSN.totalTributosEncargos - resultadoLP.totalTributosEncargos);
  const temFolha = state.pagaProLabore || state.temFuncionarios;

  // Variacao relativa ao que a empresa paga HOJE — mais intuitivo, para o
  // resumo do cliente, do que a diferenca em pontos de carga efetiva.
  const variacaoPercentual =
    resultadoSN.totalTributosEncargos > 0
      ? (economia / resultadoSN.totalTributosEncargos).toLocaleString("pt-BR", {
          style: "percent",
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : "—";

  /**
   * Frase de contexto do resumo do cliente: sem RBT12, sem parcela a deduzir e
   * sem Fator R. Anexo e Faixa aparecem porque identificam a empresa, mas cada
   * um vem com uma explicacao ao lado.
   */
  const fraseContexto = (() => {
    // "Serviços em geral (consultoria, TI…)" -> "serviços em geral"
    const atividade = parametrosLP.atividades[stateLP.atividade].label
      .split("(")[0]
      .trim()
      .toLowerCase();
    const faixa = resultadoSN.faixaEnquadrada?.faixa ?? null;
    const competencia = fmtCompetencia(state.mesReferencia);

    const inicio = `Para uma empresa de ${atividade}, optante pelo Simples Nacional no Anexo ${state.anexo} — a tabela de impostos que a lei aplica a esse tipo de atividade`;
    const meio = faixa
      ? `, e hoje na Faixa ${faixa} dessa tabela, que é definida pelo total faturado nos últimos doze meses`
      : "";
    const fim = competencia
      ? ` —, os números acima se referem a ${competencia}.`
      : " —, os números acima se referem ao mês informado na simulação.";
    return inicio + meio + fim;
  })();

  const projecao = useMemo(
    () =>
      projetarAnual(
        state.faturamento12Meses,
        state.faturamentoMes,
        state.crescimentoPctMensal,
        state.anexo,
        state.mesReferencia
      ),
    [state]
  );

  function toggle(id: SecaoId) {
    setAtivas((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Barra de ações — some na impressão */}
      <div className="print:hidden bg-gray-100 border-b border-gray-200 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-2">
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
          {/* Seleção de seções */}
          <label className="flex items-start gap-1.5 text-xs cursor-pointer select-none mb-1.5">
            <input
              type="checkbox"
              checked={resumoSimplificado}
              onChange={() => setResumoSimplificado((v) => !v)}
              className="accent-blue-700 mt-0.5"
            />
            <span>
              <strong className="text-gray-800">Resumo simplificado (para o cliente)</strong>
              <span className="text-gray-500">
                {" "}— substitui todo o detalhamento técnico por três blocos em linguagem simples.
                Por isso as seções abaixo ficam desativadas enquanto ele estiver marcado.
              </span>
            </span>
          </label>
          <div
            className={`flex flex-wrap gap-x-4 gap-y-1 ${
              resumoSimplificado ? "opacity-40 pointer-events-none" : ""
            }`}
          >
            <span className="text-xs text-gray-500 font-semibold self-center">Incluir no relatório:</span>
            {SECOES.map((s) => (
              <label key={s.id} className="flex items-center gap-1 text-xs text-gray-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ativas[s.id]}
                  disabled={resumoSimplificado}
                  onChange={() => toggle(s.id)}
                  className="accent-blue-700"
                />
                {s.label}
              </label>
            ))}
          </div>
        </div>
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

        {resumoSimplificado && (
          <div className="space-y-8">
            {/* 1) Comparação lado a lado */}
            <section>
              <TituloSecao>Quanto a empresa paga de impostos por mês</TituloSecao>
              <div className="grid grid-cols-2 gap-6">
                <div className={`rounded-lg border-2 p-5 ${snMenor ? "border-green-600 bg-green-50" : "border-gray-300"}`}>
                  <p className="text-sm text-gray-600 mb-1">Carga tributária hoje</p>
                  <p className="text-xs text-gray-400 mb-2">Regime atual: Simples Nacional</p>
                  <p className={`text-3xl font-bold font-mono ${snMenor ? "text-green-700" : "text-gray-900"}`}>
                    {fmt(resultadoSN.totalTributosEncargos)}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    equivale a {fmtPct(resultadoSN.cargaTributariaEfetiva)} de tudo o que a empresa fatura
                  </p>
                </div>
                <div className={`rounded-lg border-2 p-5 ${!snMenor ? "border-green-600 bg-green-50" : "border-gray-300"}`}>
                  <p className="text-sm text-gray-600 mb-1">Carga tributária no regime comparado</p>
                  <p className="text-xs text-gray-400 mb-2">Alternativa avaliada: Lucro Presumido</p>
                  <p className={`text-3xl font-bold font-mono ${!snMenor ? "text-green-700" : "text-gray-900"}`}>
                    {fmt(resultadoLP.totalTributosEncargos)}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    equivale a {fmtPct(resultadoLP.cargaTributariaEfetiva)} de tudo o que a empresa fatura
                  </p>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                Os valores acima somam todos os impostos e encargos do mês, incluindo o que incide
                sobre a folha de pagamento e sobre a retirada dos sócios.
              </p>
            </section>

            {/* 2) Diferença mensal */}
            <section>
              <TituloSecao>Diferença entre os dois regimes</TituloSecao>
              <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
                <div>
                  <p className="text-sm text-gray-500">Por mês</p>
                  <p className={`text-3xl font-bold font-mono ${snMenor ? "text-green-700" : "text-red-600"}`}>
                    {fmt(economia)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Em percentual</p>
                  <p className={`text-3xl font-bold font-mono ${snMenor ? "text-green-700" : "text-red-600"}`}>
                    {variacaoPercentual}
                  </p>
                </div>
              </div>
              <p className="text-base text-gray-800 mt-3">
                {snMenor ? (
                  <>
                    Mantendo o regime atual, a empresa <strong>economiza {fmt(economia)} por mês</strong>{" "}
                    em relação à alternativa avaliada.
                  </>
                ) : (
                  <>
                    Mudando para a alternativa avaliada, a empresa{" "}
                    <strong>economizaria {fmt(economia)} por mês</strong> em relação ao que paga hoje.
                  </>
                )}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                Ao longo de um ano, essa diferença chega a{" "}
                <strong className="font-mono">{fmt(economia * 12)}</strong>, se o faturamento se
                mantiver no mesmo patamar.
              </p>
            </section>

            {/* 3) Contexto da empresa */}
            <section>
              <TituloSecao>Sobre esta comparação</TituloSecao>
              <p className="text-base text-gray-800 leading-relaxed">{fraseContexto}</p>
              <p className="text-sm text-gray-500 mt-3 leading-relaxed">
                Esta análise considera o mês de referência informado. A escolha do regime também
                depende do faturamento ao longo do ano inteiro e das obrigações de cada regime —
                converse com a nossa equipe antes de decidir.
              </p>
            </section>
          </div>
        )}

        {/* Dados da simulação */}
        {!resumoSimplificado && ativas.dados && (
          <section className="mb-8">
            <TituloSecao>Dados da Simulação</TituloSecao>
            <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-sm">
              <p className="flex justify-between"><span className="text-gray-500">Anexo do Simples</span> <strong>Anexo {state.anexo}</strong></p>
              <p className="flex justify-between"><span className="text-gray-500">Meses em atividade</span> <strong>{resultadoSN.mesesAtividade}</strong></p>
              <p className="flex justify-between"><span className="text-gray-500">Faturamento do mês</span> <strong className="font-mono">{fmt(state.faturamentoMes)}</strong></p>
              <p className="flex justify-between"><span className="text-gray-500">Faturamento médio mensal</span> <strong className="font-mono">{fmt(resultadoSN.faturamentoMedioMensal)}</strong></p>
              <p className="flex justify-between"><span className="text-gray-500">RBT12 considerado</span> <strong className="font-mono">{fmt(resultadoSN.rbt12Considerado)}</strong></p>
              <p className="flex justify-between"><span className="text-gray-500">Fator R</span> <strong className="font-mono">{fmtPct(resultadoSN.fatorR)}</strong></p>
              {state.pagaProLabore && (
                <p className="flex justify-between"><span className="text-gray-500">Pró-labore ({state.socios.filter((s) => s > 0).length} sócio(s))</span> <strong className="font-mono">{fmt(resultadoSN.prolaboreTotal)}</strong></p>
              )}
              {state.temFuncionarios && (
                <p className="flex justify-between"><span className="text-gray-500">Folha ({state.qtdFuncionarios} func.)</span> <strong className="font-mono">{fmt(state.folhaPagamento)}</strong></p>
              )}
              <p className="flex justify-between col-span-2"><span className="text-gray-500">Atividade (Lucro Presumido)</span> <strong className="text-xs text-right">{parametrosLP.atividades[stateLP.atividade].label}</strong></p>
            </div>
          </section>
        )}

        {/* Faturamento 12 meses */}
        {!resumoSimplificado && ativas.faturamento && (
          <section className="mb-8">
            <TituloSecao>Faturamento dos Últimos 12 Meses (RBT12)</TituloSecao>
            <div className="grid grid-cols-4 gap-x-6 gap-y-1 text-xs font-mono">
              {state.faturamento12Meses.map((v, i) => (
                <p key={i} className="flex justify-between border-b border-gray-100 py-0.5">
                  <span className="text-gray-500 font-sans capitalize">{getLabelMes(state.mesReferencia, i)}</span>
                  <span>{fmt(v)}</span>
                </p>
              ))}
            </div>
            <div className="flex justify-between mt-3 pt-2 border-t border-gray-300 text-sm">
              <span className="font-semibold">RBT12 (soma)</span>
              <span className="font-mono font-bold">{fmt(resultadoSN.rbt12)}</span>
            </div>
            {resultadoSN.mesesAtividade < 12 && (
              <div className="flex justify-between text-sm text-gray-600">
                <span>RBT12 proporcionalizado ({resultadoSN.mesesAtividade} meses)</span>
                <span className="font-mono">{fmt(resultadoSN.rbt12Proporcional)}</span>
              </div>
            )}
          </section>
        )}

        {/* Enquadramento e DAS */}
        {!resumoSimplificado && ativas.enquadramento && resultadoSN.faixaEnquadrada && (
          <section className="mb-8">
            <TituloSecao>Enquadramento e Cálculo do DAS — Simples Nacional</TituloSecao>
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">Faixa de enquadramento</td>
                  <td className="text-right font-semibold">Faixa {resultadoSN.faixaEnquadrada.faixa} ({fmt(resultadoSN.faixaEnquadrada.de)} — {fmt(resultadoSN.faixaEnquadrada.ate)})</td>
                </tr>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">Alíquota nominal / Parcela a deduzir</td>
                  <td className="text-right font-mono">{fmtPct(resultadoSN.faixaEnquadrada.aliquotaNominal)} / {fmt(resultadoSN.faixaEnquadrada.parcelaDeduzir)}</td>
                </tr>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">Alíquota efetiva</td>
                  <td className="text-right font-mono font-bold">{fmtPct(resultadoSN.aliquotaEfetiva)}</td>
                </tr>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">DAS bruto do mês</td>
                  <td className="text-right font-mono">{fmt(resultadoSN.dasBruto)}</td>
                </tr>
                {(resultadoSN.deducaoPisCofins > 0 || resultadoSN.deducaoIcmsIss > 0) && (
                  <>
                    {resultadoSN.deducaoPisCofins > 0 && (
                      <tr className="border-b border-gray-100 text-gray-500">
                        <td className="py-1.5">(−) Retenção PIS/COFINS</td>
                        <td className="text-right font-mono">− {fmt(resultadoSN.deducaoPisCofins)}</td>
                      </tr>
                    )}
                    {resultadoSN.deducaoIcmsIss > 0 && (
                      <tr className="border-b border-gray-100 text-gray-500">
                        <td className="py-1.5">(−) ICMS-ST / retenção ISS</td>
                        <td className="text-right font-mono">− {fmt(resultadoSN.deducaoIcmsIss)}</td>
                      </tr>
                    )}
                  </>
                )}
                <tr className="font-bold">
                  <td className="py-1.5">DAS a recolher</td>
                  <td className="text-right font-mono">{fmt(resultadoSN.dasAjustado)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {/* Pró-labore e funcionários */}
        {!resumoSimplificado && ativas.folha && temFolha && (
          <section className="mb-8">
            <TituloSecao>Pró-Labore e Funcionários</TituloSecao>
            <table className="w-full text-sm">
              <tbody>
                {state.pagaProLabore && (
                  <>
                    {state.socios.filter((s) => s > 0).map((valor, i) => (
                      <tr key={i} className="border-b border-gray-100">
                        <td className="py-1.5 text-gray-500">Sócio {i + 1} — pró-labore</td>
                        <td className="text-right font-mono">{fmt(valor)} <span className="text-gray-400 text-xs">(INSS: {fmt(resultadoSN.inssPorSocio[state.socios.indexOf(valor)] ?? 0)} · IRRF: {fmt(resultadoSN.irrfPorSocio[state.socios.indexOf(valor)] ?? 0)})</span></td>
                      </tr>
                    ))}
                    <tr className="border-b border-gray-100">
                      <td className="py-1.5 text-gray-500">Pró-labore líquido total</td>
                      <td className="text-right font-mono font-semibold">{fmt(resultadoSN.prolaboreLiquido)}</td>
                    </tr>
                  </>
                )}
                {state.temFuncionarios && (
                  <>
                    <tr className="border-b border-gray-100">
                      <td className="py-1.5 text-gray-500">Funcionários CLT / folha bruta</td>
                      <td className="text-right font-mono">{state.qtdFuncionarios} func. — {fmt(state.folhaPagamento)}</td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="py-1.5 text-gray-500">FGTS ({(parametros.fgts * 100).toFixed(0)}%)</td>
                      <td className="text-right font-mono">{fmt(resultadoSN.fgts)}</td>
                    </tr>
                    {resultadoSN.inssFolhaFuncionarios > 0 && (
                      <tr className="border-b border-gray-100 text-gray-500">
                        <td className="py-1.5">INSS retido dos funcionários (estimado)</td>
                        <td className="text-right font-mono">{fmt(resultadoSN.inssFolhaFuncionarios)}</td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </section>
        )}

        {/* Resumo SN */}
        {!resumoSimplificado && ativas.resumoSN && (
          <section className="mb-8">
            <TituloSecao>Resumo — Simples Nacional</TituloSecao>
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">DAS a recolher</td>
                  <td className="text-right font-mono">{fmt(resultadoSN.dasAjustado)}</td>
                </tr>
                {(resultadoSN.cppPatronalProLabore + resultadoSN.cppPatronalFolha + resultadoSN.ratOutrasEntidades) > 0 && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">INSS Patronal + RAT/Sistema S (Anexo IV)</td>
                    <td className="text-right font-mono">{fmt(resultadoSN.cppPatronalProLabore + resultadoSN.cppPatronalFolha + resultadoSN.ratOutrasEntidades)}</td>
                  </tr>
                )}
                {resultadoSN.fgts > 0 && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">FGTS</td>
                    <td className="text-right font-mono">{fmt(resultadoSN.fgts)}</td>
                  </tr>
                )}
                <tr className="font-bold border-t-2 border-gray-400">
                  <td className="py-2">TOTAL — custo da empresa no mês</td>
                  <td className="text-right font-mono">{fmt(resultadoSN.totalTributosEncargos)}</td>
                </tr>
                <tr className="text-gray-600">
                  <td className="py-1">Carga tributária efetiva</td>
                  <td className="text-right font-mono">{state.faturamentoMes > 0 ? fmtPct(resultadoSN.cargaTributariaEfetiva) : "—"}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {/* Lucro Presumido detalhado */}
        {!resumoSimplificado && ativas.lucroPresumido && (
          <section className="mb-8">
            <TituloSecao>Lucro Presumido — Detalhamento</TituloSecao>
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">IRPJ (base {fmt(resultadoLP.impostos.basePresuncaoIRPJ)}{resultadoLP.impostos.irpjAdicional > 0 ? " + adicional 10%" : ""})</td>
                  <td className="text-right font-mono">{fmt(resultadoLP.impostos.irpj)}</td>
                </tr>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">CSLL (base {fmt(resultadoLP.impostos.basePresuncaoCSLL)})</td>
                  <td className="text-right font-mono">{fmt(resultadoLP.impostos.csll)}</td>
                </tr>
                <tr className="border-b border-gray-100">
                  <td className="py-1.5 text-gray-500">PIS (0,65%) + COFINS (3%)</td>
                  <td className="text-right font-mono">{fmt(resultadoLP.impostos.pis + resultadoLP.impostos.cofins)}</td>
                </tr>
                {atividadeIncideICMS(stateLP.atividade) && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">ICMS ({stateLP.aliquotaICMSPct}%)</td>
                    <td className="text-right font-mono">{fmt(resultadoLP.impostos.icms)}</td>
                  </tr>
                )}
                {atividadeIncideISS(stateLP.atividade) && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">ISS ({stateLP.aliquotaISSPct}%)</td>
                    <td className="text-right font-mono">{fmt(resultadoLP.impostos.iss)}</td>
                  </tr>
                )}
                {resultadoLP.cppPatronalProLabore > 0 && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">CPP Patronal s/ pró-labore (20%)</td>
                    <td className="text-right font-mono">{fmt(resultadoLP.cppPatronalProLabore)}</td>
                  </tr>
                )}
                {resultadoLP.totalEncargosFunc > 0 && (
                  <tr className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-500">Encargos s/ funcionários (FGTS + CPP + RAT/Terceiros)</td>
                    <td className="text-right font-mono">{fmt(resultadoLP.totalEncargosFunc)}</td>
                  </tr>
                )}
                <tr className="font-bold border-t-2 border-gray-400">
                  <td className="py-2">TOTAL — custo da empresa no mês</td>
                  <td className="text-right font-mono">{fmt(resultadoLP.totalTributosEncargos)}</td>
                </tr>
                <tr className="text-gray-600">
                  <td className="py-1">Carga tributária efetiva</td>
                  <td className="text-right font-mono">{state.faturamentoMes > 0 ? fmtPct(resultadoLP.cargaTributariaEfetiva) : "—"}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {/* Comparativo */}
        {!resumoSimplificado && ativas.comparativo && (
          <section className="mb-8">
            <TituloSecao>Comparativo — Custo Tributário no Mês</TituloSecao>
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
            {state.pagaProLabore && (
              <table className="w-full text-sm mt-3">
                <tbody>
                  <tr className="text-gray-500">
                    <td className="py-1">Pró-labore líquido do sócio (referência)</td>
                    <td className="text-right font-mono">SN: {fmt(resultadoSN.prolaboreLiquido)}</td>
                    <td className="text-right font-mono">LP: {fmt(resultadoLP.prolaboreLiquido)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* Projeção anual */}
        {!resumoSimplificado && ativas.projecao && state.faturamentoMes > 0 && (
          <section className="mb-8">
            <TituloSecao>Projeção Anual — Simples Nacional</TituloSecao>
            <p className="text-xs text-gray-400 mb-2">
              Crescimento estimado de {state.crescimentoPctMensal.toLocaleString("pt-BR")}% ao mês sobre o faturamento do mês de referência.
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-300 text-gray-500">
                  <th className="text-left py-1 font-semibold">Mês</th>
                  <th className="text-right py-1 font-semibold">Faturamento</th>
                  <th className="text-right py-1 font-semibold">RBT12</th>
                  <th className="text-center py-1 font-semibold">Faixa</th>
                  <th className="text-right py-1 font-semibold">Alíq. Efetiva</th>
                  <th className="text-right py-1 font-semibold">DAS</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {projecao.map((m) => (
                  <tr key={m.competencia} className="border-b border-gray-100">
                    <td className="py-0.5">
                      {m.competencia}
                      {m.passouLimite ? " ⛔" : m.passouSublimite ? " ⚠" : ""}
                    </td>
                    <td className="text-right py-0.5">{fmt(m.faturamento)}</td>
                    <td className="text-right py-0.5 text-gray-500">{fmt(m.rbt12)}</td>
                    <td className="text-center py-0.5">{m.faixa}</td>
                    <td className="text-right py-0.5">{fmtPct(m.aliquotaEfetiva)}</td>
                    <td className="text-right py-0.5 font-semibold">{fmt(m.das)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-gray-400 font-bold">
                  <td className="py-1.5 font-sans" colSpan={5}>Total de DAS projetado (12 meses)</td>
                  <td className="text-right py-1.5">{fmt(projecao.reduce((a, m) => a + m.das, 0))}</td>
                </tr>
              </tbody>
            </table>
            {projecao.some((m) => m.passouSublimite || m.passouLimite) && (
              <p className="text-xs text-gray-400 mt-1">⚠ = ultrapassa sublimite R$ 3,6 mi | ⛔ = ultrapassa limite R$ 4,8 mi (exclusão do Simples)</p>
            )}
          </section>
        )}

        {/* Rodapé */}
        <footer className="border-t border-gray-200 pt-4 mt-10 text-xs text-gray-400 leading-relaxed">
          {/* A ressalva tecnica sai do resumo do cliente: a versao em linguagem
              simples ja aparece no bloco "Sobre esta comparacao". */}
          {!resumoSimplificado && (
            <p>
              Esta análise considera apenas o mês de referência informado. A decisão entre regimes deve considerar
              a média anual de faturamento, sazonalidade, limites de receita (R$ 4,8 mi/ano no Simples; R$ 78 mi/ano
              no Lucro Presumido), obrigações acessórias e a apuração trimestral oficial de IRPJ/CSLL no Lucro Presumido.
            </p>
          )}
          <p className="mt-2 font-semibold text-gray-500">
            Ferramenta de simulação tributária, desenvolvida pela PRATIC Contabilidade
          </p>
        </footer>
      </div>
    </div>
  );
}
