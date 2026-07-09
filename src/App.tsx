import { useState, useCallback } from "react";
import { Save, History, Building2 } from "lucide-react";
import { useSimulador } from "./hooks/useSimulador";
import { useSimuladorLP } from "./hooks/useSimuladorLP";
import { useHistorico } from "./hooks/useHistorico";
import { SecaoDadosEmpresa } from "./components/SecaoDadosEmpresa";
import { SecaoFaturamento12 } from "./components/SecaoFaturamento12";
import { SecaoFaturamentoMes } from "./components/SecaoFaturamentoMes";
import { SecaoEnquadramento } from "./components/SecaoEnquadramento";
import { SecaoFatorR } from "./components/SecaoFatorR";
import { SecaoRetencoes } from "./components/SecaoRetencoes";
import { SecaoProLabore } from "./components/SecaoProLabore";
import { SecaoFuncionarios } from "./components/SecaoFuncionarios";
import { SecaoResumo } from "./components/SecaoResumo";
import { SecaoLucroPresumido } from "./components/SecaoLucroPresumido";
import { SecaoComparativo } from "./components/SecaoComparativo";
import { ModalSalvar } from "./components/ModalSalvar";
import { TelaHistorico } from "./components/TelaHistorico";
import { Toast } from "./components/Toast";
import type { SimulacaoSalva } from "./lib/historico";

type Tela = "simulador" | "historico";

interface ToastState { mensagem: string; tipo: "sucesso" | "erro" }

export default function App() {
  const { state, resultado, update, updateFaturamento12, updateFaturamento12Todos, carregarEstado } = useSimulador();
  const { stateLP, resultadoLP, updateLP, carregarEstadoLP } = useSimuladorLP(state);
  const { simulacoes, salvar, excluir, limpar } = useHistorico();

  const [tela, setTela] = useState<Tela>("simulador");
  const [modalSalvarAberto, setModalSalvarAberto] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const mostrarToast = useCallback((mensagem: string, tipo: "sucesso" | "erro" = "sucesso") => {
    setToast({ mensagem, tipo });
  }, []);

  function handleSalvar(nomeSimulacao: string) {
    const ok = salvar(
      nomeSimulacao,
      { simState: state, stateLP },
      { totalSN: resultado.totalTributosEncargos, totalLP: resultadoLP.totalTributosEncargos }
    );
    setModalSalvarAberto(false);
    mostrarToast(
      ok ? "Simulação salva com sucesso!" : "Não foi possível salvar a simulação.",
      ok ? "sucesso" : "erro"
    );
  }

  function handleAbrir(s: SimulacaoSalva) {
    carregarEstado(s.estado.simState);
    carregarEstadoLP(s.estado.stateLP);
    setTela("simulador");
    mostrarToast(`Simulação "${s.nomeSimulacao}" carregada.`);
  }

  if (tela === "historico") {
    return (
      <>
        <TelaHistorico
          simulacoes={simulacoes}
          onAbrir={handleAbrir}
          onExcluir={excluir}
          onLimpar={limpar}
          onVoltar={() => setTela("simulador")}
        />
        {toast && (
          <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">

        {/* Cabeçalho */}
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-4 shadow">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Simulador de Tributação</h1>
              <p className="text-blue-300 text-sm mt-0.5">Simples Nacional × Lucro Presumido</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setTela("historico")}
                title="Histórico de simulações"
                className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <History size={16} />
                <span className="hidden sm:inline">Histórico</span>
                {simulacoes.length > 0 && (
                  <span className="bg-blue-500 text-xs rounded-full px-1.5 py-0.5 font-bold">
                    {simulacoes.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setModalSalvarAberto(true)}
                title="Salvar simulação"
                className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm px-3 py-1.5 rounded-lg font-semibold transition-colors"
              >
                <Save size={16} />
                <span className="hidden sm:inline">Salvar</span>
              </button>
            </div>
          </div>

          {/* Campo nome da empresa */}
          <div className="mt-3 flex items-center gap-2 bg-blue-800 rounded-lg px-3 py-2">
            <Building2 size={16} className="text-blue-300 shrink-0" />
            <input
              type="text"
              value={state.nomeEmpresa}
              onChange={(e) => update("nomeEmpresa", e.target.value)}
              placeholder="Nome da empresa / cliente (opcional)"
              className="bg-transparent text-white placeholder-blue-400 text-sm flex-1 outline-none"
            />
          </div>
        </div>

        {/* Simples Nacional */}
        <div className="mb-2">
          <p className="text-xs font-bold text-blue-800 uppercase tracking-widest mb-3 px-1">— Simples Nacional —</p>
        </div>
        <SecaoDadosEmpresa state={state} mesesAtividade={resultado.mesesAtividade} update={update} />
        <SecaoFaturamento12
          state={state}
          resultado={resultado}
          updateFaturamento12={updateFaturamento12}
          updateFaturamento12Todos={updateFaturamento12Todos}
        />
        <SecaoFaturamentoMes state={state} update={update} />
        <SecaoEnquadramento resultado={resultado} />
        <SecaoRetencoes state={state} resultado={resultado} update={update} />
        <SecaoProLabore state={state} resultado={resultado} update={update} />
        <SecaoFuncionarios state={state} resultado={resultado} update={update} />
        <SecaoFatorR state={state} resultado={resultado} update={update} numero={8} />
        <SecaoResumo resultado={resultado} faturamentoMes={state.faturamentoMes} numero={9} />

        {/* Lucro Presumido */}
        <div className="mt-6 mb-2">
          <p className="text-xs font-bold text-purple-800 uppercase tracking-widest mb-3 px-1">— Lucro Presumido —</p>
        </div>
        <SecaoLucroPresumido
          stateLP={stateLP}
          simState={state}
          resultado={resultadoLP}
          updateLP={updateLP}
        />

        {/* Comparativo */}
        <div className="mt-2 mb-2">
          <p className="text-xs font-bold text-orange-700 uppercase tracking-widest mb-3 px-1">— Comparativo —</p>
        </div>
        <SecaoComparativo
          resultadoSN={resultado}
          resultadoLP={resultadoLP}
          faturamentoMes={state.faturamentoMes}
          pagaProLabore={state.pagaProLabore}
        />

        <footer className="text-center text-xs text-gray-400 mt-8 pb-4">
          Ferramenta de simulação tributária, desenvolvida pela <strong className="text-gray-500">PRATIC Contabilidade</strong>
        </footer>
      </div>

      {/* Modal salvar */}
      {modalSalvarAberto && (
        <ModalSalvar
          nomeEmpresa={state.nomeEmpresa}
          onSalvar={handleSalvar}
          onFechar={() => setModalSalvarAberto(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />
      )}
    </div>
  );
}
