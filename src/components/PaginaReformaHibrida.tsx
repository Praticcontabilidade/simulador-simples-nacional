import type { ReactNode } from "react";
import { ArrowLeft, Scale, AlertTriangle, Target, CheckCircle2, XCircle } from "lucide-react";
import { fmt, InputMoney } from "./ui";
import { PainelParametrosReforma } from "./PainelParametrosReforma";
import { SecaoProjecaoTransicao } from "./SecaoProjecaoTransicao";
import type { Anexo } from "../lib/calculos";
import type {
  ParametrosReforma,
  ResultadoReforma,
  PontoEquilibrio,
  LinhaSensibilidade,
  Recomendacao,
} from "../lib/calculosReformaHibrido";
import { TEXTO_RECOMENDACAO } from "../lib/calculosReformaHibrido";
import type { StateReforma } from "../hooks/useReformaHibrido";

/** Percentual com uma casa decimal, conforme padrão pt-BR desta aba. */
function pct1(fracao: number): string {
  return (
    (fracao * 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + "%"
  );
}

function ReformaSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-teal-200 shadow-sm overflow-hidden mb-4">
      <div className="bg-teal-800 text-white px-4 py-2 flex items-center gap-2">
        <span className="font-semibold text-sm uppercase tracking-wide">{title}</span>
      </div>
      <div className="p-4 bg-white space-y-3">{children}</div>
    </div>
  );
}

function Linha({
  label,
  value,
  forte,
  sinal,
}: {
  label: string;
  value: string;
  forte?: boolean;
  sinal?: "positivo" | "negativo" | "neutro";
}) {
  const cor =
    sinal === "positivo" ? "text-green-700" : sinal === "negativo" ? "text-red-600" : "text-gray-900";
  return (
    <div
      className={`flex items-start justify-between gap-3 px-2 py-1 rounded text-sm ${
        forte ? "bg-gray-50 font-semibold" : ""
      }`}
    >
      <span className="text-gray-700">{label}</span>
      <span className={`font-mono shrink-0 ${cor}`}>{value}</span>
    </div>
  );
}

const ESTILO_BANNER: Record<Recomendacao, { classe: string; Icone: typeof CheckCircle2 }> = {
  HIBRIDO_CARGA: { classe: "border-green-400 bg-green-50 text-green-900", Icone: CheckCircle2 },
  HIBRIDO_CREDITO: { classe: "border-green-400 bg-green-50 text-green-900", Icone: CheckCircle2 },
  LIMITROFE: { classe: "border-yellow-400 bg-yellow-50 text-yellow-900", Icone: AlertTriangle },
  MANTER_DAS: { classe: "border-red-400 bg-red-50 text-red-900", Icone: XCircle },
};

interface Props {
  anexo: Anexo;
  rbt12Considerado: number;
  faturamentoMes: number;
  stateReforma: StateReforma;
  resultado: ResultadoReforma;
  pontoB2B: PontoEquilibrio;
  pontoInsumos: PontoEquilibrio;
  sensibilidade: LinhaSensibilidade[];
  parametros: ParametrosReforma;
  updateReforma: <K extends keyof StateReforma>(key: K, value: StateReforma[K]) => void;
  updateParametro: <K extends keyof ParametrosReforma>(key: K, value: ParametrosReforma[K]) => void;
  updateFracaoAnexo: (anexo: Anexo, value: number) => void;
  restaurarParametros: () => void;
  /** Vindo do atalho da tela principal: abre os parametros ja expandidos. */
  abrirParametros?: boolean;
  onVoltar: () => void;
}

export function PaginaReformaHibrida({
  anexo,
  rbt12Considerado,
  faturamentoMes,
  stateReforma,
  resultado,
  pontoB2B,
  pontoInsumos,
  sensibilidade,
  parametros,
  updateReforma,
  updateParametro,
  updateFracaoAnexo,
  restaurarParametros,
  abrirParametros = false,
  onVoltar,
}: Props) {
  const r = resultado;
  const banner = ESTILO_BANNER[r.recomendacao];
  const BannerIcone = banner.Icone;

  // O destaque segue a recomendação (que já pondera o crédito repassado ao cliente),
  // não apenas a carga própria. No caso limítrofe nenhum cenário é destacado.
  const vence: "A" | "B" | null =
    r.recomendacao === "MANTER_DAS" ? "A" : r.recomendacao === "LIMITROFE" ? null : "B";
  const destaque = "border-green-500 bg-green-50/40";
  const neutro = "border-gray-200";
  const vencedorA = vence === "A" ? destaque : neutro;
  const vencedorB = vence === "B" ? destaque : neutro;

  // Rótulo factual: qual cenário tem a menor carga tributária própria.
  const menorCarga: "A" | "B" = r.cargaHibrida < r.cargaUnificada ? "B" : "A";

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Cabeçalho */}
        <div className="bg-teal-900 text-white rounded-xl px-6 py-4 mb-4 shadow flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Scale size={22} className="text-teal-300" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Reforma Tributária (IBS/CBS)</h1>
              <p className="text-teal-300 text-sm mt-0.5">
                DAS unificado × Regime híbrido (débito e crédito)
              </p>
            </div>
          </div>
          <button
            onClick={onVoltar}
            className="flex items-center gap-1.5 bg-teal-800 hover:bg-teal-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
            Voltar
          </button>
        </div>

        {/* Entradas */}
        <ReformaSection title="Dados da operação">
          <div className="bg-teal-50 border border-teal-100 rounded px-3 py-2 text-xs text-teal-800 space-y-0.5">
            <p className="font-semibold">Dados reaproveitados do simulador principal:</p>
            <p>• Anexo: <span className="font-mono">{anexo}</span></p>
            <p>• RBT12 considerado: <span className="font-mono">{fmt(rbt12Considerado)}</span></p>
            <p>• Faturamento do mês: <span className="font-mono">{fmt(faturamentoMes)}</span></p>
            <p>
              • Alíquota efetiva do Simples:{" "}
              <span className="font-mono">{pct1(r.aliquotaEfetivaSimples)}</span>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0">
              Compras / insumos tributáveis no mês
              <span className="block text-xs text-gray-400 font-normal">
                Só o que gera crédito de IBS/CBS no regime regular
              </span>
            </label>
            <div className="flex-1">
              <InputMoney
                value={stateReforma.comprasInsumosMes}
                onChange={(v) => updateReforma("comprasInsumosMes", v)}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0 sm:pt-1">
              % do faturamento vendido a PJ (B2B)
              <span className="block text-xs text-gray-400 font-normal">
                Clientes do regime regular, que aproveitam o crédito
              </span>
            </label>
            <div className="flex-1 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(stateReforma.percentualB2B * 100)}
                onChange={(e) => updateReforma("percentualB2B", parseInt(e.target.value, 10) / 100)}
                className="flex-1 accent-teal-700"
              />
              <div className="relative w-24 shrink-0">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(stateReforma.percentualB2B * 100)}
                  onChange={(e) =>
                    updateReforma(
                      "percentualB2B",
                      Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) / 100
                    )
                  }
                  className="w-full border border-gray-300 rounded pl-2 pr-6 py-1.5 text-sm bg-yellow-50 text-right focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0">
              Redutor setorial de alíquota IBS/CBS
              <span className="block text-xs text-gray-400 font-normal">
                0% = sem redução; ex.: 60% para setores com redução
              </span>
            </label>
            <div className="relative flex-1">
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={Math.round(stateReforma.redutorSetorial * 100)}
                onChange={(e) =>
                  updateReforma(
                    "redutorSetorial",
                    Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) / 100
                  )
                }
                className="w-full border border-gray-300 rounded pl-3 pr-7 py-1.5 text-sm bg-yellow-50 text-right focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
            </div>
          </div>
        </ReformaSection>

        {/* Dois cenários lado a lado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className={`rounded-lg border-2 ${vencedorA} bg-white shadow-sm overflow-hidden`}>
            <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-gray-800">Cenário A — DAS Unificado</span>
              {vence === "A" && (
                <span className="text-[10px] font-bold uppercase tracking-wide bg-green-600 text-white px-1.5 py-0.5 rounded shrink-0">
                  Recomendado
                </span>
              )}
              {vence !== "A" && menorCarga === "A" && (
                <span className="text-[10px] font-bold uppercase tracking-wide bg-gray-500 text-white px-1.5 py-0.5 rounded shrink-0">
                  Menor carga própria
                </span>
              )}
            </div>
            <div className="p-3 space-y-0.5">
              <Linha label="DAS bruto do mês" value={fmt(r.dasBruto)} />
              <Linha
                label={`IBS/CBS embutido no DAS (${pct1(r.fracaoIbsCbsNoDAS)})`}
                value={fmt(r.ibsCbsEmbutidoNoDAS)}
              />
              <Linha label="Demais tributos no DAS" value={fmt(r.dasReduzido)} />
              <div className="border-t border-gray-200 my-1" />
              <Linha label="Carga tributária própria" value={fmt(r.cargaUnificada)} forte />
              <Linha label="Crédito repassado ao cliente" value={fmt(r.creditoAoClienteUnificado)} />
              <Linha
                label="IBS/CBS dos insumos não recuperado (vira custo)"
                value={fmt(r.ibsCbsInsumosNaoRecuperado)}
                sinal="negativo"
              />
            </div>
          </div>

          <div className={`rounded-lg border-2 ${vencedorB} bg-white shadow-sm overflow-hidden`}>
            <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-gray-800">Cenário B — Regime Híbrido</span>
              {vence === "B" && (
                <span className="text-[10px] font-bold uppercase tracking-wide bg-green-600 text-white px-1.5 py-0.5 rounded shrink-0">
                  Recomendado
                </span>
              )}
              {vence !== "B" && menorCarga === "B" && (
                <span className="text-[10px] font-bold uppercase tracking-wide bg-gray-500 text-white px-1.5 py-0.5 rounded shrink-0">
                  Menor carga própria
                </span>
              )}
            </div>
            <div className="p-3 space-y-0.5">
              <Linha label="DAS reduzido (sem IBS/CBS)" value={fmt(r.dasReduzido)} />
              <Linha
                label={`Débito de IBS/CBS (${pct1(r.aliquotaSaida)})`}
                value={fmt(r.debitoIbsCbs)}
              />
              <Linha
                label={`− Crédito sobre insumos (${pct1(r.aliquotaEntrada)})`}
                value={fmt(r.creditoIbsCbs)}
                sinal="positivo"
              />
              <Linha label="= IBS/CBS a recolher" value={fmt(r.ibsCbsARecolher)} />
              {r.saldoCredorAcumulado > 0 && (
                <Linha
                  label="Saldo credor acumulado"
                  value={fmt(r.saldoCredorAcumulado)}
                  sinal="positivo"
                />
              )}
              <Linha label="+ Custo de conformidade" value={fmt(r.custoConformidade)} />
              <div className="border-t border-gray-200 my-1" />
              <Linha label="Carga tributária própria" value={fmt(r.cargaHibrida)} forte />
              <Linha label="Crédito repassado ao cliente" value={fmt(r.creditoAoClienteHibrido)} />
            </div>
          </div>
        </div>

        {/* Banner de recomendação */}
        <div
          className={`rounded-lg border-2 px-4 py-3 mb-4 flex items-start gap-3 ${banner.classe}`}
        >
          <BannerIcone size={22} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-sm">{TEXTO_RECOMENDACAO[r.recomendacao]}</p>
            <p className="text-xs mt-1">
              Diferença de carga própria:{" "}
              <strong className="font-mono">
                {r.deltaCargaPropria >= 0 ? "+" : "−"}
                {fmt(Math.abs(r.deltaCargaPropria))}
              </strong>{" "}
              · Ganho de crédito capturável:{" "}
              <strong className="font-mono">{fmt(r.ganhoCapturavel)}</strong> · Vantagem líquida:{" "}
              <strong className="font-mono">
                {r.vantagemLiquida >= 0 ? "+" : "−"}
                {fmt(Math.abs(r.vantagemLiquida))}
              </strong>
            </p>
          </div>
        </div>

        {/* Ponto de equilíbrio */}
        <ReformaSection title="Ponto de equilíbrio">
          <div className="flex items-start gap-2 text-sm text-gray-700">
            <Target size={16} className="shrink-0 mt-0.5 text-teal-700" />
            {pontoB2B.atingivel && pontoB2B.valor !== null ? (
              <p>
                O híbrido passa a compensar a partir de{" "}
                <strong className="font-mono text-teal-800">{pct1(pontoB2B.valor)}</strong> de
                faturamento B2B (hoje:{" "}
                <span className="font-mono">{pct1(stateReforma.percentualB2B)}</span>).
              </p>
            ) : (
              <p>
                Não há percentual de B2B que faça o híbrido compensar —{" "}
                <span className="italic">{pontoB2B.motivo}</span>.
              </p>
            )}
          </div>

          <div className="flex items-start gap-2 text-sm text-gray-700">
            <Target size={16} className="shrink-0 mt-0.5 text-teal-700" />
            {pontoInsumos.atingivel && pontoInsumos.valor !== null ? (
              <p>
                Seriam necessários{" "}
                <strong className="font-mono text-teal-800">{fmt(pontoInsumos.valor)}</strong> de
                insumos tributáveis por mês (hoje:{" "}
                <span className="font-mono">{fmt(stateReforma.comprasInsumosMes)}</span>).
              </p>
            ) : (
              <p>
                Não há volume de insumos que faça o híbrido compensar —{" "}
                <span className="italic">{pontoInsumos.motivo}</span>.
              </p>
            )}
          </div>
        </ReformaSection>

        {/* Tabela de sensibilidade */}
        <ReformaSection title="Sensibilidade ao % de faturamento B2B">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="text-left px-3 py-1.5 font-semibold text-gray-700">% B2B</th>
                  <th className="text-right px-3 py-1.5 font-semibold text-gray-700">
                    Vantagem líquida
                  </th>
                  <th className="text-left px-3 py-1.5 font-semibold text-gray-700">Recomendação</th>
                </tr>
              </thead>
              <tbody>
                {sensibilidade.map((linha) => {
                  const atual =
                    Math.abs(linha.percentualB2B - stateReforma.percentualB2B) < 0.005;
                  return (
                    <tr
                      key={linha.percentualB2B}
                      className={`border-t border-gray-100 ${atual ? "bg-teal-50 font-semibold" : ""}`}
                    >
                      <td className="px-3 py-1 font-mono">
                        {pct1(linha.percentualB2B)}
                        {atual && (
                          <span className="ml-1.5 text-[10px] uppercase tracking-wide text-teal-700">
                            atual
                          </span>
                        )}
                      </td>
                      <td
                        className={`text-right px-3 py-1 font-mono ${
                          linha.vantagemLiquida >= 0 ? "text-green-700" : "text-red-600"
                        }`}
                      >
                        {linha.vantagemLiquida >= 0 ? "+" : "−"}
                        {fmt(Math.abs(linha.vantagemLiquida))}
                      </td>
                      <td className="px-3 py-1 text-xs text-gray-600">
                        {TEXTO_RECOMENDACAO[linha.recomendacao]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ReformaSection>

        {/* Alertas */}
        {r.alertaLimiteRBT12 && (
          <div className="rounded-lg border-2 border-orange-300 bg-orange-50 px-4 py-3 mb-4 flex items-start gap-2 text-sm text-orange-800">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <span>
              RBT12 acima de {fmt(parametros.limiteIbsDentroDoSimples)}: o IBS não pode ser recolhido
              dentro do Simples Nacional. Além da opção pelo híbrido, é preciso avaliar o regime
              regular pleno.
            </span>
          </div>
        )}

        {r.saldoCredorAcumulado > 0 && (
          <div className="rounded-lg border-2 border-blue-300 bg-blue-50 px-4 py-3 mb-4 flex items-start gap-2 text-sm text-blue-800">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <span>
              A operação acumula saldo credor de{" "}
              <strong className="font-mono">{fmt(r.saldoCredorAcumulado)}</strong> no período — o
              crédito supera o débito e não é recuperado no mês. Isso muda a análise de fluxo de
              caixa e deve ser considerado na decisão.
            </span>
          </div>
        )}

        {/* Projeção da transição — entre o ponto de equilíbrio e os parâmetros */}
        <SecaoProjecaoTransicao
          resultado={r}
          parametros={parametros}
          faturamentoMes={faturamentoMes}
        />

        {/* Parâmetros editáveis */}
        <PainelParametrosReforma
          parametros={parametros}
          updateParametro={updateParametro}
          updateFracaoAnexo={updateFracaoAnexo}
          restaurarParametros={restaurarParametros}
          iniciarAberto={abrirParametros}
        />

        {/* Rodapé fixo da aba */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-xs text-gray-500 leading-relaxed">
          Estimativa baseada em parâmetros editáveis. A opção pelo regime híbrido é semestral
          (Resolução CGSN nº 186/2026), com primeira janela em setembro de 2026 e efeitos a partir de
          2027. Ferramenta de apoio à decisão — não substitui a apuração oficial nem o parecer do
          responsável técnico.
        </div>

        <footer className="text-center text-xs text-gray-400 mt-8 pb-4">
          Ferramenta de simulação tributária, desenvolvida pela{" "}
          <strong className="text-gray-500">PRATIC Contabilidade</strong>
        </footer>
      </div>
    </div>
  );
}
