import { useState, useCallback, useRef, useMemo, type ChangeEvent } from "react";
import { Save, History, Building2, FileUp, Presentation, FileSpreadsheet, Share2 } from "lucide-react";
import { useSimulador, type SimuladorState } from "./hooks/useSimulador";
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
import { SecaoProjecao } from "./components/SecaoProjecao";
import { SecaoLucroPresumido } from "./components/SecaoLucroPresumido";
import { SecaoComparativo } from "./components/SecaoComparativo";
import { AlertaLimites } from "./components/AlertaLimites";
import { ModalSalvar } from "./components/ModalSalvar";
import { TelaHistorico } from "./components/TelaHistorico";
import { ModoApresentacao } from "./components/ModoApresentacao";
import { ModalCompartilhar } from "./components/ModalCompartilhar";
import { Toast } from "./components/Toast";
import { parsePGDAS } from "./lib/importarPGDAS";
import { parseFolha } from "./lib/importarFolha";
import type { SimulacaoSalva } from "./lib/historico";
import { calcularTudo, parametros } from "./lib/calculos";
import { calcularLucroPresumido } from "./lib/calculosLucroPresumido";
import { extrairDadosDaURL, gerarLinkCompartilhavel } from "./lib/compartilhar";

type Tela = "simulador" | "historico" | "apresentacao" | "compartilhado";

interface ToastState { mensagem: string; tipo: "sucesso" | "erro" }

export default function App() {
  const {
    state, resultado, update, updateFaturamento12, updateFaturamento12Todos,
    updateSocio, adicionarSocio, removerSocio, carregarEstado, aplicarImportacao, isImportado,
  } = useSimulador();
  const { stateLP, resultadoLP, updateLP, carregarEstadoLP } = useSimuladorLP(state);
  const { simulacoes, salvar, excluir, limpar } = useHistorico();

  const dadosCompartilhados = useMemo(() => extrairDadosDaURL(), []);
  const [tela, setTela] = useState<Tela>(() => (dadosCompartilhados ? "compartilhado" : "simulador"));
  const [modalSalvarAberto, setModalSalvarAberto] = useState(false);
  const [modalCompartilharAberto, setModalCompartilharAberto] = useState(false);
  const [linkCompartilhado, setLinkCompartilhado] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [importando, setImportando] = useState(false);
  const [importandoFolha, setImportandoFolha] = useState(false);
  const [exportandoXLSX, setExportandoXLSX] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputFolhaRef = useRef<HTMLInputElement>(null);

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

  function handleAbrirCompartilhamento() {
    const url = gerarLinkCompartilhavel(state, stateLP);
    setLinkCompartilhado(url);
    setModalCompartilharAberto(true);
  }

  async function handleExportarXLSX() {
    setExportandoXLSX(true);
    try {
      const { exportarSimulacaoXLSX } = await import("./lib/exportarXLSX");
      await exportarSimulacaoXLSX(state, stateLP, resultado, resultadoLP);
      mostrarToast("Planilha exportada com sucesso!");
    } catch {
      mostrarToast("Erro ao gerar a planilha. Tente novamente.", "erro");
    } finally {
      setExportandoXLSX(false);
    }
  }

  function handleAbrirCompartilhadoParaEditar() {
    if (!dadosCompartilhados) return;
    carregarEstado(dadosCompartilhados.simState);
    carregarEstadoLP(dadosCompartilhados.stateLP);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setTela("simulador");
    mostrarToast("Simulação compartilhada aberta para edição.");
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

  if (tela === "compartilhado" && dadosCompartilhados) {
    const resultadoSNCompartilhado = calcularTudo({ ...dadosCompartilhados.simState });
    const resultadoLPCompartilhado = calcularLucroPresumido({
      faturamentoMes: dadosCompartilhados.simState.faturamentoMes,
      atividade: dadosCompartilhados.stateLP.atividade,
      aliquotaICMSPct: dadosCompartilhados.stateLP.aliquotaICMSPct,
      aliquotaISSPct: dadosCompartilhados.stateLP.aliquotaISSPct,
      pagaProLabore: dadosCompartilhados.simState.pagaProLabore,
      socios: dadosCompartilhados.simState.socios,
      temFuncionarios: dadosCompartilhados.simState.temFuncionarios,
      folhaPagamento: dadosCompartilhados.simState.folhaPagamento,
      salarioMinimo: parametros.salarioMinimo,
      tetoINSS: parametros.tetoINSS,
    });
    return (
      <ModoApresentacao
        state={dadosCompartilhados.simState}
        stateLP={dadosCompartilhados.stateLP}
        resultadoSN={resultadoSNCompartilhado}
        resultadoLP={resultadoLPCompartilhado}
        modoCompartilhado
        onAbrirParaEditar={handleAbrirCompartilhadoParaEditar}
      />
    );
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
              <h1 className="text-xl font-bold tracking-tight">Simulador de Tributação</h1>
              <p className="text-blue-300 text-sm mt-0.5">Simples Nacional × Lucro Presumido</p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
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
                onClick={handleExportarXLSX}
                disabled={exportandoXLSX}
                title="Exportar planilha XLSX"
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-sm px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              >
                <FileSpreadsheet size={16} />
                <span className="hidden sm:inline">{exportandoXLSX ? "Gerando..." : "Exportar XLSX"}</span>
              </button>
              <button
                onClick={handleAbrirCompartilhamento}
                title="Gerar link / QR Code para compartilhar"
                className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <Share2 size={16} />
                <span className="hidden sm:inline">Compartilhar</span>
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
        <AlertaLimites alerta={resultado.alertaLimite} rbt12Considerado={resultado.rbt12Considerado} />

        {/* Simples Nacional */}
        <div className="mb-2">
          <p className="text-xs font-bold text-blue-800 uppercase tracking-widest mb-3 px-1">— Simples Nacional —</p>
        </div>
        <SecaoDadosEmpresa
          state={state}
          mesesAtividade={resultado.mesesAtividade}
          update={update}
          isImportado={isImportado}
        />
        <SecaoFaturamento12
          state={state}
          resultado={resultado}
          updateFaturamento12={updateFaturamento12}
          updateFaturamento12Todos={updateFaturamento12Todos}
          update={update}
          isImportado={isImportado}
        />
        <SecaoFaturamentoMes state={state} update={update} isImportado={isImportado} />
        <SecaoEnquadramento resultado={resultado} />
        <SecaoRetencoes state={state} resultado={resultado} update={update} isImportado={isImportado} />
        <SecaoProLabore
          state={state}
          resultado={resultado}
          update={update}
          updateSocio={updateSocio}
          adicionarSocio={adicionarSocio}
          removerSocio={removerSocio}
          isImportado={isImportado}
        />
        <SecaoFuncionarios state={state} resultado={resultado} update={update} isImportado={isImportado} />
        <SecaoFatorR state={state} resultado={resultado} update={update} numero={8} />
        <SecaoResumo resultado={resultado} faturamentoMes={state.faturamentoMes} numero={9} />
        <SecaoProjecao state={state} update={update} />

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

      {modalSalvarAberto && (
        <ModalSalvar
          nomeEmpresa={state.nomeEmpresa}
          onSalvar={handleSalvar}
          onFechar={() => setModalSalvarAberto(false)}
        />
      )}

      {modalCompartilharAberto && (
        <ModalCompartilhar url={linkCompartilhado} onFechar={() => setModalCompartilharAberto(false)} />
      )}

      {toast && <Toast mensagem={toast.mensagem} tipo={toast.tipo} onFechar={() => setToast(null)} />}
    </div>
  );
}
