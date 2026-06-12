import { useSimulador } from "./hooks/useSimulador";
import { useSimuladorLP } from "./hooks/useSimuladorLP";
import { SecaoDadosEmpresa } from "./components/SecaoDadosEmpresa";
import { SecaoFaturamento12 } from "./components/SecaoFaturamento12";
import { SecaoFaturamentoMes } from "./components/SecaoFaturamentoMes";
import { SecaoEnquadramento } from "./components/SecaoEnquadramento";
import { SecaoFatorR } from "./components/SecaoFatorR";
import { SecaoReparticao } from "./components/SecaoReparticao";
import { SecaoRetencoes } from "./components/SecaoRetencoes";
import { SecaoProLabore } from "./components/SecaoProLabore";
import { SecaoFuncionarios } from "./components/SecaoFuncionarios";
import { SecaoResumo } from "./components/SecaoResumo";
import { SecaoLucroPresumido } from "./components/SecaoLucroPresumido";
import { SecaoComparativo } from "./components/SecaoComparativo";

export default function App() {
  const { state, resultado, update, updateFaturamento12 } = useSimulador();
  const { stateLP, resultadoLP, updateLP } = useSimuladorLP(state);

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-6 shadow">
          <h1 className="text-xl font-bold tracking-tight">Simulador de Tributação</h1>
          <p className="text-blue-300 text-sm mt-0.5">Simples Nacional × Lucro Presumido — Comparativo</p>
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
        />
        <SecaoFaturamentoMes state={state} update={update} />
        <SecaoEnquadramento resultado={resultado} />
        <SecaoFatorR state={state} resultado={resultado} update={update} />
        <SecaoReparticao resultado={resultado} />
        <SecaoRetencoes state={state} resultado={resultado} update={update} />
        <SecaoProLabore state={state} resultado={resultado} update={update} />
        <SecaoFuncionarios state={state} resultado={resultado} update={update} />
        <SecaoResumo resultado={resultado} faturamentoMes={state.faturamentoMes} />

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
          ⚠️ Ferramenta de simulação — não substitui orientação contábil profissional.
          Os cálculos são baseados nas tabelas vigentes e podem não refletir situações específicas da sua empresa.
        </footer>
      </div>
    </div>
  );
}
