import { useState } from "react";
import { ArrowLeft, Search, AlertTriangle, XCircle, Save } from "lucide-react";
import { Section, InputRow, InputMoney, ResultRow, fmt, fmtPct } from "./ui";
import { AlertaLimites } from "./AlertaLimites";
import type { Anexo } from "../lib/calculos";
import type { StateDiagnostico } from "../hooks/useDiagnosticoReverso";
import type { ResultadoDiagnostico } from "../lib/diagnosticoReverso";

interface Props {
  state: StateDiagnostico;
  resultado: ResultadoDiagnostico;
  update: <K extends keyof StateDiagnostico>(key: K, value: StateDiagnostico[K]) => void;
  onSalvar: (nomeSimulacao: string, nomeEmpresa: string) => void;
  onVoltar: () => void;
}

export function PaginaDiagnosticoReverso({ state, resultado, update, onSalvar, onVoltar }: Props) {
  const [nomeSimulacao, setNomeSimulacao] = useState("");
  const [nomeEmpresa, setNomeEmpresa] = useState("");

  function handleSalvar() {
    if (!nomeSimulacao.trim()) return;
    onSalvar(nomeSimulacao.trim(), nomeEmpresa.trim());
    setNomeSimulacao("");
  }

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Cabeçalho */}
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-4 shadow flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Search size={22} className="text-blue-300" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Diagnóstico Reverso do Simples</h1>
              <p className="text-blue-300 text-sm mt-0.5">A partir da guia (DAS), estime a faixa e o RBT12</p>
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

        {/* Formulário */}
        <Section number={1} title="Dados para o diagnóstico">
          <InputRow label="Anexo do Simples Nacional">
            <select
              value={state.anexo}
              onChange={(e) => update("anexo", e.target.value as Anexo)}
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              <option value="I">Anexo I — Comércio</option>
              <option value="II">Anexo II — Indústria</option>
              <option value="III">Anexo III — Serviços (Fator R ou geral)</option>
              <option value="IV">Anexo IV — Serviços (construção, vigilância, etc.)</option>
              <option value="V">Anexo V — Serviços (intelectuais)</option>
            </select>
          </InputRow>

          <InputRow label="Situação da empresa">
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name="situacao"
                  checked={state.situacao === "estabelecida"}
                  onChange={() => update("situacao", "estabelecida")}
                  className="accent-blue-700"
                />
                12 meses ou mais
              </label>
              <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name="situacao"
                  checked={state.situacao === "nova"}
                  onChange={() => update("situacao", "nova")}
                  className="accent-blue-700"
                />
                Iniciando agora / menos de 12 meses
              </label>
            </div>
          </InputRow>

          <InputRow label="O que você tem em mãos?">
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name="modo"
                  checked={state.modo === "A"}
                  onChange={() => update("modo", "A")}
                  className="accent-blue-700"
                />
                Só tenho o valor da guia (assume faturamento mensal estável)
              </label>
              <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name="modo"
                  checked={state.modo === "B"}
                  onChange={() => update("modo", "B")}
                  className="accent-blue-700"
                />
                Tenho o faturamento do mês que gerou a guia (mais preciso)
              </label>
            </div>
          </InputRow>

          <InputRow label="Valor da guia — DAS (R$)">
            <InputMoney value={state.dasValor} onChange={(v) => update("dasValor", v)} />
          </InputRow>

          {state.modo === "B" && (
            <InputRow label="Faturamento do mês que gerou a guia (R$)">
              <InputMoney value={state.faturamentoMes} onChange={(v) => update("faturamentoMes", v)} />
            </InputRow>
          )}
        </Section>

        {/* Resultado */}
        {!resultado.sucesso ? (
          resultado.mensagemErro && (state.dasValor > 0) ? (
            <div className="rounded-lg border-2 border-red-300 bg-red-50 px-4 py-3 mb-4 flex items-start gap-2 text-sm text-red-800">
              <XCircle size={18} className="shrink-0 mt-0.5" />
              <span>{resultado.mensagemErro}</span>
            </div>
          ) : null
        ) : (
          <>
            {resultado.alertaLimite && (
              <AlertaLimites
                alerta={resultado.alertaLimite}
                rbt12Considerado={resultado.rbt12Estimado ?? 0}
              />
            )}

            {resultado.avisoAmbiguidade && (
              <div className="rounded-lg border-2 border-orange-300 bg-orange-50 px-4 py-3 mb-4 flex items-start gap-2 text-sm text-orange-800">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <span>{resultado.avisoAmbiguidade}</span>
              </div>
            )}

            {resultado.aproximado && (
              <div className="rounded-lg border-2 border-blue-200 bg-blue-50 px-4 py-3 mb-4 flex items-start gap-2 text-sm text-blue-800">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <span>
                  Os valores informados não bateram exatamente com nenhuma faixa (comum em guias
                  reais, por pequenas diferenças de arredondamento). Foi usada a faixa mais próxima
                  como estimativa.
                </span>
              </div>
            )}

            <Section number={2} title="Resultado do diagnóstico">
              <ResultRow
                label="Faixa identificada"
                value={`Faixa ${resultado.faixaIdentificada?.faixa}`}
                highlight
              />
              <ResultRow
                label="Intervalo de RBT12 dessa faixa"
                value={`${fmt(resultado.faixaIdentificada?.de ?? 0)} — ${fmt(resultado.faixaIdentificada?.ate ?? 0)}`}
              />

              {resultado.rbt12IndeterminadoNaFaixa1 ? (
                <div className="bg-blue-50 border border-blue-100 rounded px-3 py-2 text-xs text-blue-700">
                  Na Faixa 1 a alíquota efetiva é igual à alíquota nominal para qualquer RBT12 dentro da
                  faixa (parcela a deduzir = 0), portanto não é possível apontar um valor exato de RBT12 —
                  apenas confirmar que ele está entre {fmt(resultado.faixaIdentificada?.de ?? 0)} e{" "}
                  {fmt(resultado.faixaIdentificada?.ate ?? 0)}.
                </div>
              ) : (
                <ResultRow label="RBT12 estimado" value={fmt(resultado.rbt12Estimado ?? 0)} highlight />
              )}

              <ResultRow
                label="Alíquota efetiva"
                value={resultado.aliquotaEfetiva !== null ? fmtPct(resultado.aliquotaEfetiva) : "—"}
              />

              {resultado.faturamentoMesEstimado !== null && (
                <ResultRow label="Faturamento mensal estimado" value={fmt(resultado.faturamentoMesEstimado)} />
              )}

              {resultado.distanciaProximaFaixa !== null && (
                <ResultRow
                  label="Falta para subir de faixa"
                  value={fmt(resultado.distanciaProximaFaixa)}
                />
              )}
              {resultado.faixaIdentificada?.faixa === 6 && !resultado.rbt12IndeterminadoNaFaixa1 && (
                <p className="text-xs text-gray-400">Faixa máxima do Simples Nacional.</p>
              )}

              <div className="bg-gray-50 border border-gray-200 rounded px-3 py-2 text-xs text-gray-600 mt-1">
                Premissa utilizada:{" "}
                <strong>
                  {resultado.premissa === "estavel" && "faturamento mensal estável (Modo A)"}
                  {resultado.premissa === "informado" && "faturamento do mês informado pelo usuário (Modo B)"}
                  {resultado.premissa === "proporcionalizada" &&
                    "estimativa proporcionalizada — empresa com menos de 12 meses de atividade, RBT12 = 12 × faturamento do único mês conhecido"}
                </strong>
              </div>
            </Section>

            {/* Salvar no histórico */}
            <Section number={3} title="Salvar este diagnóstico">
              <InputRow label="Nome do diagnóstico">
                <input
                  type="text"
                  value={nomeSimulacao}
                  onChange={(e) => setNomeSimulacao(e.target.value)}
                  placeholder="Ex: Diagnóstico guia maio/2026"
                  className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </InputRow>
              <InputRow label="Empresa / cliente (opcional)">
                <input
                  type="text"
                  value={nomeEmpresa}
                  onChange={(e) => setNomeEmpresa(e.target.value)}
                  placeholder="Nome da empresa / cliente"
                  className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </InputRow>
              <button
                onClick={handleSalvar}
                disabled={!nomeSimulacao.trim()}
                className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Save size={15} />
                Salvar no histórico
              </button>
            </Section>
          </>
        )}

        <footer className="text-center text-xs text-gray-400 mt-8 pb-4">
          Ferramenta de simulação tributária, desenvolvida pela <strong className="text-gray-500">PRATIC Contabilidade</strong>
        </footer>
      </div>
    </div>
  );
}
