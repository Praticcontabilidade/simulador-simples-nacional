import { NO_SERVIDOR } from "./lib/integraContador";
import { useState, useCallback, useRef, type ChangeEvent } from "react";
import { Save, History, Building2, FileUp, Presentation, Search, Scale, Calculator } from "lucide-react";
import { useSimulador, type SimuladorState } from "./hooks/useSimulador";
import { useSimuladorLP } from "./hooks/useSimuladorLP";
import { useSimuladorLR } from "./hooks/useSimuladorLR";
import { useSimuladorCreditos } from "./hooks/useSimuladorCreditos";
import { useHistorico } from "./hooks/useHistorico";
import { useDiagnosticoReverso } from "./hooks/useDiagnosticoReverso";
import { useReformaHibrido, type StateReforma } from "./hooks/useReformaHibrido";
import { SecaoDadosEmpresa } from "./components/SecaoDadosEmpresa";
import { SecaoFaturamento12 } from "./components/SecaoFaturamento12";
import { SecaoFaturamentoMes } from "./components/SecaoFaturamentoMes";
import { SecaoEnquadramento } from "./components/SecaoEnquadramento";
import { SecaoFatorR } from "./components/SecaoFatorR";
import { SecaoRetencoes } from "./components/SecaoRetencoes";
import { SecaoProLabore } from "./components/SecaoProLabore";
import { SecaoFuncionarios } from "./components/SecaoFuncionarios";
import { SecaoResumo } from "./components/SecaoResumo";
import { SecaoProjecao } from "./components/SecaoProjecao";
import { SecaoLucroPresumido } from "./components/SecaoLucroPresumido";
import { SecaoLucroReal } from "./components/SecaoLucroReal";
import { SecaoComparativo } from "./components/SecaoComparativo";
import { SecaoCreditos } from "./components/SecaoCreditos";
import { SecaoSublimite } from "./components/SecaoSublimite";
import { SecaoIntegraContador } from "./components/SecaoIntegraContador";
import { ChipAliquotasIVA } from "./components/ChipAliquotasIVA";
import { AlertaLimites } from "./components/AlertaLimites";
import { ModalSalvar } from "./components/ModalSalvar";
import { TelaHistorico } from "./components/TelaHistorico";
import { ModoApresentacao } from "./components/ModoApresentacao";
import { PaginaDiagnosticoReverso } from "./components/PaginaDiagnosticoReverso";
import { PaginaReformaHibrida } from "./components/PaginaReformaHibrida";
import { PaginaCalculadoraIVA } from "./components/PaginaCalculadoraIVA";
import { Toast } from "./components/Toast";
import { parsePGDAS } from "./lib/importarPGDAS";
import { parseFolha } from "./lib/importarFolha";
import type { SimulacaoSalva, EstadoReforma } from "./lib/historico";

type Tela = "simulador" | "historico" | "apresentacao" | "diagnostico" | "reforma" | "calculadora";

interface ToastState { mensagem: string; tipo: "sucesso" | "erro" }

export default function App() {
  const {
    state, resultado, update, updateFaturamento12, updateFaturamento12Todos,
    updateSocio, adicionarSocio, removerSocio, carregarEstado, aplicarImportacao,
  } = useSimulador();
  const { stateLP, resultadoLP, updateLP, carregarEstadoLP } = useSimuladorLP(state);
  const { stateLR, resultadoLR, updateLR, carregarEstadoLR } = useSimuladorLR(state, stateLP, resultadoLP);
  const { simulacoes, salvar, salvarDiagnostico, excluir, limpar } = useHistorico();
  const diagnostico = useDiagnosticoReverso();
  const reforma = useReformaHibrido(state.anexo, resultado.rbt12Considerado, state.faturamentoMes);
  const {
    stateCreditos, resultadoCreditos, updateRegimeCreditos, updateDespesa, updateCreditavel,
    marcarTodasCreditaveis, restaurarCreditaveisPadrao, carregarEstadoCreditos,
  } = useSimuladorCreditos(reforma.parametros);

  const [tela, setTela] = useState<Tela>("simulador");
  // Atalho do chip de alíquotas: abre a Reforma com os parâmetros já expandidos.
  const [abrirParametrosReforma, setAbrirParametrosReforma] = useState(false);
  const [modalSalvarAberto, setModalSalvarAberto] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [importando, setImportando] = useState(false);
  const [importandoFolha, setImportandoFolha] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputFolhaRef = useRef<HTMLInputElement>(null);

  const mostrarToast = useCallback((mensagem: string, tipo: "sucesso" | "erro" = "sucesso") => {
    setToast({ mensagem, tipo });
  }, []);

  function handleSalvar(nomeSimulacao: string) {
    const estadoReforma: EstadoReforma = {
      comprasInsumosMes: reforma.stateReforma.comprasInsumosMes,
      percentualB2B: reforma.stateReforma.percentualB2B,
      redutorSetorial: reforma.stateReforma.redutorSetorial,
      recomendacao: reforma.resultado.recomendacao,
      vantagemLiquida: reforma.resultado.vantagemLiquida,
    };
    const ok = salvar(
      nomeSimulacao,
      { simState: state, stateLP, stateLR, creditos: stateCreditos, reforma: estadoReforma },
      {
        totalSN: resultado.totalTributosEncargos,
        totalLP: resultadoLP.totalTributosEncargos,
        totalLR: resultadoLR.totalTributosEncargos,
      }
    );
    setModalSalvarAberto(false);
    mostrarToast(
      ok ? "Simulação salva com sucesso!" : "Não foi possível salvar a simulação.",
      ok ? "sucesso" : "erro"
    );
  }

  function handleAbrir(s: SimulacaoSalva) {
    if (s.tipo === "diagnosticoReverso") return; // salvaguarda; roteado por handleAbrirDiagnostico
    const estado = s.estado as {
      simState: SimuladorState;
      stateLP: typeof stateLP;
      stateLR?: Partial<typeof stateLR>;
      creditos?: Partial<typeof stateCreditos>;
      reforma?: Partial<StateReforma>;
    };
    carregarEstado(estado.simState);
    carregarEstadoLP(estado.stateLP);
    // Registros salvos antes do módulo do Lucro Real não têm o campo: volta ao padrão.
    carregarEstadoLR(estado.stateLR);
    carregarEstadoCreditos(estado.creditos);
    // Registros salvos antes do módulo da Reforma não têm o campo: zera a aba.
    reforma.carregarEstadoReforma(estado.reforma);
    setTela("simulador");
    mostrarToast(`Simulação "${s.nomeSimulacao}" carregada.`);
  }

  function handleAbrirDiagnostico(s: SimulacaoSalva) {
    const estado = s.estado as { input: typeof diagnostico.input };
    diagnostico.update("anexo", estado.input.anexo);
    diagnostico.update("situacao", estado.input.situacao);
    diagnostico.update("modo", estado.input.modo);
    diagnostico.update("dasValor", estado.input.dasValor);
    diagnostico.update("faturamentoMes", estado.input.faturamentoMes ?? 0);
    setTela("diagnostico");
    mostrarToast(`Diagnóstico "${s.nomeSimulacao}" carregado.`);
  }

  function handleSalvarDiagnostico(nomeSimulacao: string, nomeEmpresa: string) {
    const ok = salvarDiagnostico(
      nomeSimulacao,
      nomeEmpresa,
      { input: diagnostico.input, resultado: diagnostico.resultado },
      {
        anexo: diagnostico.input.anexo,
        faixa: diagnostico.resultado.faixaIdentificada?.faixa ?? null,
        rbt12Estimado: diagnostico.resultado.rbt12Estimado,
        aliquotaEfetiva: diagnostico.resultado.aliquotaEfetiva,
      }
    );
    mostrarToast(
      ok ? "Diagnóstico salvo com sucesso!" : "Não foi possível salvar o diagnóstico.",
      ok ? "sucesso" : "erro"
    );
  }

  async function handleImportarPDF(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite reimportar o mesmo arquivo
    if (!file) return;
    setImportando(true);
    try {
      // Import dinâmico: o pdfjs-dist só é baixado quando o usuário importa
      const { extrairTextoPDF } = await import("./lib/extrairTextoPDF");
      const texto = await extrairTextoPDF(file);
      const dados = parsePGDAS(texto);

      const campos: Partial<SimuladorState> = {};
      if (dados.nomeEmpresa) campos.nomeEmpresa = dados.nomeEmpresa;
      if (dados.dataInicio) campos.dataInicio = dados.dataInicio;
      if (dados.mesReferencia) campos.mesReferencia = dados.mesReferencia;
      if (dados.faturamentoMes !== null) campos.faturamentoMes = dados.faturamentoMes;
      if (dados.anexo) campos.anexo = dados.anexo;
      if (dados.substituicaoIcmsIss !== null) campos.substituicaoIcmsIss = dados.substituicaoIcmsIss;
      if (dados.faturamento12Meses.some((v) => v !== null)) {
        campos.faturamento12Meses = dados.faturamento12Meses.map((v) => v ?? 0);
      }

      if (Object.keys(campos).length === 0) {
        mostrarToast("Não foi possível ler dados do PDF. Verifique se é uma declaração PGDAS-D.", "erro");
      } else {
        aplicarImportacao(campos);
        const msg =
          dados.avisos.length > 0
            ? `Dados importados com avisos: ${dados.avisos[0]}`
            : `Dados de "${dados.nomeEmpresa ?? "empresa"}" importados com sucesso!`;
        mostrarToast(msg, dados.avisos.length > 0 ? "erro" : "sucesso");
      }
    } catch {
      mostrarToast("Erro ao ler o PDF. Verifique o arquivo e tente novamente.", "erro");
    } finally {
      setImportando(false);
    }
  }

  async function handleImportarFolha(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportandoFolha(true);
    try {
      const { extrairTextoPDF } = await import("./lib/extrairTextoPDF");
      const texto = await extrairTextoPDF(file);
      const dados = parseFolha(texto);

      const campos: Partial<SimuladorState> = {};
      if (dados.socios.length > 0) {
        campos.pagaProLabore = true;
        campos.socios = dados.socios;
      }
      if (dados.qtdFuncionarios > 0) {
        campos.temFuncionarios = true;
        campos.qtdFuncionarios = dados.qtdFuncionarios;
        if (dados.folhaPagamento !== null) campos.folhaPagamento = dados.folhaPagamento;
      }

      if (Object.keys(campos).length === 0) {
        mostrarToast("Não foi possível ler dados do PDF. Verifique se é o Extrato Mensal da folha (Domínio).", "erro");
      } else {
        aplicarImportacao(campos);
        const partes: string[] = [];
        if (dados.socios.length > 0) partes.push(`${dados.socios.length} sócio(s)`);
        if (dados.qtdFuncionarios > 0) partes.push(`${dados.qtdFuncionarios} funcionário(s)`);
        const msg =
          dados.avisos.length > 0
            ? `Folha importada com avisos: ${dados.avisos[0]}`
            : `Folha importada: ${partes.join(" e ")}.`;
        mostrarToast(msg, dados.avisos.length > 0 ? "erro" : "sucesso");
      }
    } catch {
      mostrarToast("Erro ao ler o PDF da folha. Verifique o arquivo e tente novamente.", "erro");
    } finally {
      setImportandoFolha(false);
    }
  }

  if (tela === "diagnostico") {
    return (
      <>
        <PaginaDiagnosticoReverso
          state={diagnostico.state}
          resultado={diagnostico.resultado}
          update={diagnostico.update}
          onSalvar={handleSalvarDiagnostico}
          onVoltar={() => setTela("simulador")}
        />
        {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
      </>
    );
  }

  if (tela === "calculadora") {
    return (
      <>
        <PaginaCalculadoraIVA
          parametros={reforma.parametros}
          totalDespesasCreditaveis={resultadoCreditos.totalDespesas}
          faturamentoMes={state.faturamentoMes}
          onVoltar={() => setTela("simulador")}
        />
        {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
      </>
    );
  }

  if (tela === "reforma") {
    return (
      <>
        <PaginaReformaHibrida
          anexo={state.anexo}
          rbt12Considerado={resultado.rbt12Considerado}
          faturamentoMes={state.faturamentoMes}
          stateReforma={reforma.stateReforma}
          resultado={reforma.resultado}
          pontoB2B={reforma.pontoB2B}
          pontoInsumos={reforma.pontoInsumos}
          sensibilidade={reforma.sensibilidade}
          parametros={reforma.parametros}
          updateReforma={reforma.updateReforma}
          updateParametro={reforma.updateParametro}
          updateFracaoAnexo={reforma.updateFracaoAnexo}
          restaurarParametros={reforma.restaurarParametros}
          abrirParametros={abrirParametrosReforma}
          onVoltar={() => {
            setAbrirParametrosReforma(false);
            setTela("simulador");
          }}
        />
        {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
      </>
    );
  }

  if (tela === "historico") {
    return (
      <>
        <TelaHistorico
          simulacoes={simulacoes}
          onAbrir={handleAbrir}
          onAbrirDiagnostico={handleAbrirDiagnostico}
          onExcluir={excluir}
          onLimpar={limpar}
          onVoltar={() => setTela("simulador")}
        />
        {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
      </>
    );
  }

  if (tela === "apresentacao") {
    return (
      <ModoApresentacao
        state={state}
        stateLP={stateLP}
        resultadoSN={resultado}
        resultadoLP={resultadoLP}
        onVoltar={() => setTela("simulador")}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-3xl mx-auto">

        {/* Cabeçalho */}
        <div className="bg-blue-900 text-white rounded-xl px-6 py-4 mb-4 shadow">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              {NO_SERVIDOR && (
                <a href="/" className="inline-block text-blue-300 hover:text-white text-xs mb-1">← Monitor fiscal</a>
              )}
              <h1 className="text-xl font-bold tracking-tight">Simulador de Tributação</h1>
              <p className="text-blue-300 text-sm mt-0.5">Simples Nacional × Lucro Presumido × Lucro Real</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleImportarPDF}
                className="hidden"
              />
              <input
                ref={fileInputFolhaRef}
                type="file"
                accept="application/pdf"
                onChange={handleImportarFolha}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importando}
                title="Importar declaração PGDAS-D (PDF)"
                className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              >
                <FileUp size={15} />
                <span className="hidden sm:inline">{importando ? "Lendo PDF..." : "Importar PGDASD PDF"}</span>
              </button>
              <button
                onClick={() => fileInputFolhaRef.current?.click()}
                disabled={importandoFolha}
                title="Importar Extrato Mensal da folha de pagamento (Domínio)"
                className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              >
                <FileUp size={15} />
                <span className="hidden sm:inline">{importandoFolha ? "Lendo PDF..." : "Importar FolPag"}</span>
              </button>
              <button
                onClick={() => setTela("apresentacao")}
                title="Modo apresentação / Exportar relatório em PDF"
                className="flex items-center gap-1.5 bg-purple-700 hover:bg-purple-600 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <Presentation size={16} />
                <span className="hidden sm:inline">Apresentar</span>
              </button>
              <button
                onClick={() => setTela("reforma")}
                title="Reforma Tributária — DAS unificado × regime híbrido (IBS/CBS)"
                className="flex items-center gap-1.5 bg-teal-700 hover:bg-teal-600 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <Scale size={16} />
                <span className="hidden sm:inline">Reforma</span>
              </button>
              <button
                onClick={() => setTela("calculadora")}
                title="Calculadora avulsa de IBS/CBS para uma operação"
                className="flex items-center gap-1.5 bg-teal-700 hover:bg-teal-600 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <Calculator size={16} />
                <span className="hidden sm:inline">Calculadora IBS/CBS</span>
              </button>
              <button
                onClick={() => setTela("diagnostico")}
                title="Diagnóstico reverso a partir da guia (DAS)"
                className="flex items-center gap-1.5 bg-orange-600 hover:bg-orange-500 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <Search size={16} />
                <span className="hidden sm:inline">Diagnóstico</span>
              </button>
              <button
                onClick={() => setTela("historico")}
                title="Histórico de simulações"
                className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <History size={16} />
                <span className="hidden sm:inline">Histórico</span>
                {simulacoes.length > 0 && (
                  <span className="bg-blue-500 text-xs rounded-full px-1.5 py-0.5 font-bold">{simulacoes.length}</span>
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

        {/* Alerta de limites do Simples */}
        <AlertaLimites alerta={resultado.alertaLimite} rba={resultado.rba} />

        <ChipAliquotasIVA
          parametros={reforma.parametros}
          onEditar={() => {
            setAbrirParametrosReforma(true);
            setTela("reforma");
          }}
        />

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
          update={update}
        />
        <SecaoFaturamentoMes state={state} update={update} />
        <SecaoEnquadramento resultado={resultado} />
        <SecaoRetencoes state={state} resultado={resultado} update={update} />
        <SecaoProLabore
          state={state}
          resultado={resultado}
          update={update}
          updateSocio={updateSocio}
          adicionarSocio={adicionarSocio}
          removerSocio={removerSocio}
        />
        <SecaoFuncionarios state={state} resultado={resultado} update={update} />
        <SecaoFatorR state={state} resultado={resultado} update={update} numero={8} />
        <SecaoSublimite state={state} resultado={resultado} update={update} numero={9} />
        <SecaoResumo resultado={resultado} faturamentoMes={state.faturamentoMes} numero={10} />
        <SecaoProjecao state={state} update={update} />
        <SecaoIntegraContador
          resultado={resultado}
          aplicarImportacao={aplicarImportacao}
          numero={12}
          onMensagem={mostrarToast}
        />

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

        {/* Lucro Real */}
        <div className="mt-6 mb-2">
          <p className="text-xs font-bold text-indigo-800 uppercase tracking-widest mb-3 px-1">— Lucro Real —</p>
        </div>
        <SecaoLucroReal
          stateLR={stateLR}
          stateLP={stateLP}
          simState={state}
          resultado={resultadoLR}
          updateLR={updateLR}
          updateLP={updateLP}
        />

        {/* Comparativo */}
        <div className="mt-2 mb-2">
          <p className="text-xs font-bold text-orange-700 uppercase tracking-widest mb-3 px-1">— Comparativo —</p>
        </div>
        <SecaoComparativo
          resultadoSN={resultado}
          resultadoLP={resultadoLP}
          resultadoLR={resultadoLR}
          faturamentoMes={state.faturamentoMes}
          pagaProLabore={state.pagaProLabore}
        />

        <SecaoCreditos
          stateCreditos={stateCreditos}
          resultado={resultadoCreditos}
          updateRegimeCreditos={updateRegimeCreditos}
          updateDespesa={updateDespesa}
          updateCreditavel={updateCreditavel}
          marcarTodasCreditaveis={marcarTodasCreditaveis}
          restaurarCreditaveisPadrao={restaurarCreditaveisPadrao}
        />

        <footer className="text-center text-xs text-gray-400 mt-8 pb-4">
          Ferramenta de simulação tributária, desenvolvida pela <strong className="text-gray-500">PRATIC Contabilidade</strong>
        </footer>
      </div>

      {modalSalvarAberto && (
        <ModalSalvar
          nomeEmpresa={state.nomeEmpresa}
          onSalvar={handleSalvar}
          onFechar={() => setModalSalvarAberto(false)}
        />
      )}

      {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
    </div>
  );
}
