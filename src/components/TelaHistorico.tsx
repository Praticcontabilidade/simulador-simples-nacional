import { useState } from "react";
import { ArrowLeft, Folder, Trash2, FolderOpen, Trash, Search } from "lucide-react";
import { fmt, fmtPct } from "./ui";
import type { SimulacaoSalva, ResumoDiagnostico } from "../lib/historico";

interface Props {
  simulacoes: SimulacaoSalva[];
  onAbrir: (s: SimulacaoSalva) => void;
  onAbrirDiagnostico: (s: SimulacaoSalva) => void;
  onExcluir: (id: string) => void;
  onLimpar: () => void;
  onVoltar: () => void;
}

function fmtData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function TelaHistorico({ simulacoes, onAbrir, onAbrirDiagnostico, onExcluir, onLimpar, onVoltar }: Props) {
  const [confirmarExcluir, setConfirmarExcluir] = useState<string | null>(null);
  const [confirmarLimpar, setConfirmarLimpar] = useState(false);

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Cabeçalho */}
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-6 shadow flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Folder size={22} className="text-blue-300" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Histórico de Simulações</h1>
              <p className="text-blue-300 text-sm mt-0.5">Simulações salvas neste navegador</p>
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

        {simulacoes.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center shadow-sm">
            <FolderOpen size={48} className="mx-auto mb-3 text-gray-300" />
            <p className="text-gray-500 text-sm">Nenhuma simulação salva ainda.</p>
            <p className="text-gray-400 text-xs mt-1">
              Preencha os dados e clique em "Salvar simulação" para guardar um cenário.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3 mb-4">
              {simulacoes.map((s) => {
                const ehDiagnostico = s.tipo === "diagnosticoReverso";
                const resumoDiag = ehDiagnostico ? (s.resumo as ResumoDiagnostico) : null;

                return (
                  <div
                    key={s.id}
                    className="bg-white rounded-xl border border-gray-200 shadow-sm p-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {ehDiagnostico && (
                            <span className="flex items-center gap-1 bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded">
                              <Search size={10} />
                              Diagnóstico reverso
                            </span>
                          )}
                          <p className="font-semibold text-gray-800 truncate">{s.nomeSimulacao}</p>
                        </div>
                        <p className="text-sm text-gray-500 truncate">
                          {s.nomeEmpresa || <span className="italic">Sem nome de empresa</span>}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{fmtData(s.dataSalva)}</p>
                      </div>

                      {/* Resumo */}
                      {ehDiagnostico && resumoDiag ? (
                        <div className="flex gap-4 text-xs shrink-0">
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Anexo</p>
                            <p className="font-mono font-semibold text-orange-700">{resumoDiag.anexo}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Faixa</p>
                            <p className="font-mono font-semibold text-orange-700">{resumoDiag.faixa ?? "—"}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">RBT12 est.</p>
                            <p className="font-mono font-semibold text-orange-700">
                              {resumoDiag.rbt12Estimado !== null ? fmt(resumoDiag.rbt12Estimado) : "—"}
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Alíq. efetiva</p>
                            <p className="font-mono font-semibold text-orange-700">
                              {resumoDiag.aliquotaEfetiva !== null ? fmtPct(resumoDiag.aliquotaEfetiva) : "—"}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-4 text-xs shrink-0">
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Simples</p>
                            <p className="font-mono font-semibold text-blue-800">
                              {fmt((s.resumo as { totalSN: number }).totalSN)}
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Lucro Pres.</p>
                            <p className="font-mono font-semibold text-purple-800">
                              {fmt((s.resumo as { totalLP: number }).totalLP)}
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-gray-400 uppercase tracking-wide">Menor</p>
                            <p className="font-semibold text-green-700 text-xs">
                              {(s.resumo as { totalSN: number; totalLP: number }).totalSN <=
                              (s.resumo as { totalSN: number; totalLP: number }).totalLP
                                ? "SN ✓"
                                : "LP ✓"}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Botões */}
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => (ehDiagnostico ? onAbrirDiagnostico(s) : onAbrir(s))}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-sm px-3 py-1.5 rounded-lg font-medium transition-colors"
                      >
                        <FolderOpen size={15} />
                        Abrir
                      </button>

                      {confirmarExcluir === s.id ? (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => { onExcluir(s.id); setConfirmarExcluir(null); }}
                            className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded-lg font-medium"
                          >
                            Confirmar exclusão
                          </button>
                          <button
                            onClick={() => setConfirmarExcluir(null)}
                            className="border border-gray-300 text-gray-600 text-xs px-3 py-1.5 rounded-lg"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmarExcluir(s.id)}
                          className="flex items-center gap-1 border border-red-200 text-red-600 hover:bg-red-50 text-sm px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <Trash2 size={15} />
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Limpar tudo */}
            <div className="text-right">
              {confirmarLimpar ? (
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => { onLimpar(); setConfirmarLimpar(false); }}
                    className="bg-red-600 hover:bg-red-700 text-white text-sm px-4 py-2 rounded-lg font-medium"
                  >
                    Confirmar — limpar tudo
                  </button>
                  <button
                    onClick={() => setConfirmarLimpar(false)}
                    className="border border-gray-300 text-gray-600 text-sm px-4 py-2 rounded-lg"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmarLimpar(true)}
                  className="flex items-center gap-1.5 ml-auto text-sm text-red-500 hover:text-red-700 border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Trash size={15} />
                  Limpar todo o histórico
                </button>
              )}
            </div>
          </>
        )}

        <p className="text-center text-xs text-gray-400 mt-8 pb-4">
          Os dados são salvos apenas neste navegador/computador (localStorage).
        </p>
      </div>
    </div>
  );
}
