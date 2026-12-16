import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Info,
  Loader2,
  Plug,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Section, ResultRow, fmt, fmtPct } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import {
  buscarPacoteNaPonte,
  compararComOficial,
  entradasDoPacote,
  ErroPacote,
  lerPacoteDeArquivo,
  listarPacotesDaPonte,
  PONTE_URL_PADRAO,
  NO_SERVIDOR,
  type PacoteSimulador,
  type ResumoPacote,
} from "../lib/integraContador";

interface Props {
  resultado: ResultadoCalculo;
  aplicarImportacao: (campos: Partial<SimuladorState>) => void;
  numero: number;
  onMensagem?: (texto: string, tipo: "sucesso" | "erro") => void;
}

/**
 * Importa dados reais do Integra Contador e confere o simulador contra o cálculo
 * da Receita Federal.
 *
 * O navegador não fala com a API do Serpro (mTLS + certificado e-CNPJ). Quem fala
 * é a ponte local do projeto Integra Contador, que grava um "Pacote Simulador":
 *
 *   python ponte_simulador.py exportar --cnpj 00.000.000/0000-00
 *   python ponte_simulador.py servir            # abre 127.0.0.1:8765
 *
 * Nenhum certificado, senha ou token passa por esta tela.
 */
export function SecaoIntegraContador({ resultado, aplicarImportacao, numero, onMensagem }: Props) {
  const [pacote, setPacote] = useState<PacoteSimulador | null>(null);
  const [lista, setLista] = useState<ResumoPacote[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ponte, setPonte] = useState(PONTE_URL_PADRAO);

  function avisar(texto: string, tipo: "sucesso" | "erro") {
    if (onMensagem) onMensagem(texto, tipo);
  }

  function aplicar(p: PacoteSimulador) {
    setPacote(p);
    setErro(null);
    aplicarImportacao(entradasDoPacote(p) as Partial<SimuladorState>);
    const nome = p.entradas.nomeEmpresa || p.entradas.cnpj;
    avisar(`Dados de ${nome} (PA ${p.entradas.mesReferencia}) importados do Integra Contador.`, "sucesso");
  }

  async function handleArquivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCarregando(true);
    try {
      aplicar(await lerPacoteDeArquivo(file));
    } catch (err) {
      const msg = err instanceof ErroPacote ? err.message : "Não foi possível ler o pacote.";
      setErro(msg);
      avisar(msg, "erro");
    } finally {
      setCarregando(false);
    }
  }

  async function handleListar() {
    setCarregando(true);
    setErro(null);
    try {
      const l = await listarPacotesDaPonte(ponte);
      setLista(l);
      if (l.length === 0) {
        setErro(NO_SERVIDOR ? "Ainda não há nenhum pacote no sistema." : "A ponte respondeu, mas não há nenhum pacote gerado ainda. Rode 'python ponte_simulador.py exportar'.");
      }
    } catch (err) {
      const msg = err instanceof ErroPacote ? err.message : "Falha ao falar com a ponte.";
      setErro(msg);
      setLista(null);
    } finally {
      setCarregando(false);
    }
  }

  async function handleCarregar(r: ResumoPacote) {
    setCarregando(true);
    try {
      aplicar(await buscarPacoteNaPonte(r.cnpj, r.pa, ponte));
    } catch (err) {
      const msg = err instanceof ErroPacote ? err.message : "Falha ao carregar o pacote.";
      setErro(msg);
      avisar(msg, "erro");
    } finally {
      setCarregando(false);
    }
  }

  const conferencia = pacote
    ? compararComOficial(
        resultado.dasPorTributo,
        resultado.apuracao.total,
        pacote.oficial,
        pacote.origem?.avisos ?? [],
        resultado.situacaoLimites
      )
    : null;

  return (
    <Section number={numero} title="Integra Contador — dados reais e conferência">
      <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded px-3 py-2">
        <Info size={14} className="shrink-0 mt-0.5" />
        <span>
          {NO_SERVIDOR
            ? "Os pacotes com os dados reais da declaração vêm do sistema da Pratic (mesmo login do monitor). Nenhum certificado, senha ou token passa por esta tela."
            : "A API do Serpro exige certificado e-CNPJ e não pode ser chamada pelo navegador. A ponte local do projeto Integra Contador busca a declaração do cliente e grava um pacote JSON — nenhum certificado, senha ou token passa por esta tela."}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="inline-flex items-center gap-2 cursor-pointer bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium px-3 py-2 rounded">
          <FileJson size={15} />
          Abrir pacote (.json)
          <input type="file" accept=".json,application/json" onChange={handleArquivo} className="hidden" />
        </label>

        <div className="flex items-end gap-2">
          {!NO_SERVIDOR && <div>
            <label className="block text-xs text-gray-500 mb-1">Ponte local</label>
            <input
              type="text"
              value={ponte}
              onChange={(e) => setPonte(e.target.value.trim())}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm w-56 font-mono"
            />
          </div>}
          <button
            onClick={handleListar}
            disabled={carregando}
            className="inline-flex items-center gap-2 border border-blue-300 text-blue-800 hover:bg-blue-50 text-sm font-medium px-3 py-2 rounded disabled:opacity-50"
          >
            {carregando ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            Buscar pacotes
          </button>
        </div>
      </div>

      {!NO_SERVIDOR && <div className="text-xs text-gray-400 font-mono px-1">
        python ponte_simulador.py exportar --cnpj 00.000.000/0000-00 &nbsp;·&nbsp; python
        ponte_simulador.py servir
      </div>}

      {erro && (
        <div className="flex items-start gap-2 text-sm bg-red-50 border border-red-200 rounded px-3 py-2 text-red-800">
          <XCircle size={15} className="shrink-0 mt-0.5" />
          <span>{erro}</span>
        </div>
      )}

      {lista && lista.length > 0 && (
        <div className="border border-gray-200 rounded overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
              <tr>
                <th className="text-left px-3 py-1.5 font-medium">Empresa</th>
                <th className="text-left px-3 py-1.5 font-medium">CNPJ</th>
                <th className="text-left px-3 py-1.5 font-medium">PA</th>
                <th className="text-right px-3 py-1.5 font-medium">Receita do mês</th>
                <th className="px-3 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.arquivo} className="border-t border-gray-100">
                  <td className="px-3 py-1.5">{r.nomeEmpresa || "—"}</td>
                  <td className="px-3 py-1.5 font-mono text-xs">{r.cnpj}</td>
                  <td className="px-3 py-1.5 font-mono text-xs">
                    {r.pa.slice(4)}/{r.pa.slice(0, 4)}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono">
                    {typeof r.faturamentoMes === "number" ? fmt(r.faturamentoMes) : "—"}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <button
                      onClick={() => handleCarregar(r)}
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline text-xs font-medium"
                    >
                      <Download size={13} />
                      Carregar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pacote && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-2 text-sm text-blue-900 bg-blue-50 border border-blue-200 rounded px-3 py-2">
            <Plug size={15} className="shrink-0" />
            <span>
              <strong>{pacote.entradas.nomeEmpresa || pacote.entradas.cnpj}</strong> · PA{" "}
              {pacote.entradas.mesReferencia} · Anexo {pacote.entradas.anexo} · ambiente{" "}
              {pacote.origem?.ambiente || "?"} · {pacote.origem?.chamadasCobradas ?? 0} chamada(s)
              cobrada(s)
            </span>
          </div>

          {/* Contexto fiscal que vem no pacote */}
          {(pacote.fiscal?.regimeApuracao ||
            pacote.fiscal?.temMensagensNovasCaixaPostal !== null) && (
            <div className="space-y-1">
              {pacote.fiscal?.regimeApuracao && (
                <ResultRow
                  label="Regime de apuração de receitas"
                  value={pacote.fiscal.regimeApuracao === "caixa" ? "Caixa" : "Competência"}
                />
              )}
              {pacote.fiscal?.temMensagensNovasCaixaPostal !== null &&
                pacote.fiscal?.temMensagensNovasCaixaPostal !== undefined && (
                  <ResultRow
                    label="Caixa Postal e-CAC"
                    value={
                      pacote.fiscal.temMensagensNovasCaixaPostal
                        ? "Há mensagem nova não lida"
                        : "Sem mensagem nova"
                    }
                  />
                )}
            </div>
          )}

          {/* Conferência contra a Receita */}
          {conferencia && (
            <div className="border-2 border-gray-200 rounded overflow-hidden">
              <div
                className={`px-3 py-2 text-sm font-semibold flex items-center gap-2 ${
                  conferencia.linhas.length === 0
                    ? "bg-gray-50 text-gray-700"
                    : conferencia.divergencias === 0
                      ? "bg-green-50 text-green-800"
                      : "bg-red-50 text-red-800"
                }`}
              >
                {conferencia.linhas.length === 0 ? (
                  <Info size={15} />
                ) : conferencia.divergencias === 0 ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertTriangle size={15} />
                )}
                {conferencia.veredito}
              </div>

              {conferencia.linhas.length > 0 && (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                    <tr>
                      <th className="text-left px-3 py-1.5 font-medium">Tributo</th>
                      <th className="text-right px-3 py-1.5 font-medium">Simulador</th>
                      <th className="text-right px-3 py-1.5 font-medium">Receita Federal</th>
                      <th className="text-right px-3 py-1.5 font-medium">Diferença</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conferencia.linhas.map((l) => (
                      <tr
                        key={l.tributo}
                        className={`border-t border-gray-100 ${
                          l.tributo === "total" ? "bg-gray-50 font-semibold" : ""
                        } ${l.divergente ? "bg-red-50" : ""}`}
                      >
                        <td className="px-3 py-1.5">{l.rotulo}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{fmt(l.simulador)}</td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          {l.oficial === null ? "—" : fmt(l.oficial)}
                        </td>
                        <td
                          className={`px-3 py-1.5 text-right font-mono ${
                            l.divergente ? "text-red-700 font-semibold" : "text-gray-400"
                          }`}
                        >
                          {l.diferenca === null
                            ? "—"
                            : `${l.diferenca > 0 ? "+" : ""}${fmt(l.diferenca)}`}
                          {l.diferencaPct !== null && l.divergente && (
                            <span className="block text-xs font-normal">
                              {fmtPct(l.diferencaPct)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="px-3 py-2 text-xs text-gray-500 border-t border-gray-100">
                Fonte dos valores oficiais:{" "}
                {conferencia.fonte === "transdeclaracao_sem_transmissao"
                  ? "PGDASD/TRANSDECLARACAO11 com indicadorTransmissao = false (cálculo da própria RFB, sem transmitir declaração)"
                  : conferencia.fonte === "declaracao_pdf"
                    ? "PDF da declaração transmitida"
                    : conferencia.fonte}
                .
              </div>
            </div>
          )}

          {conferencia && conferencia.alertas.length > 0 && (
            <div className="space-y-1">
              {conferencia.alertas.map((a, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-xs bg-yellow-50 border border-yellow-200 rounded px-3 py-1.5 text-yellow-900"
                >
                  <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                  <span>{a}</span>
                </div>
              ))}
            </div>
          )}

          {pacote.fiscal?.declaracoesDoAno?.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-blue-700 hover:underline text-xs font-medium">
                Declarações do ano ({pacote.fiscal.declaracoesDoAno.length})
              </summary>
              <table className="w-full text-xs mt-2 border border-gray-200 rounded">
                <thead className="bg-gray-50 text-gray-500 uppercase">
                  <tr>
                    <th className="text-left px-2 py-1 font-medium">PA</th>
                    <th className="text-left px-2 py-1 font-medium">Operação</th>
                    <th className="text-left px-2 py-1 font-medium">Malha</th>
                    <th className="text-left px-2 py-1 font-medium">DAS</th>
                  </tr>
                </thead>
                <tbody>
                  {pacote.fiscal.declaracoesDoAno.map((d, i) => (
                    <tr key={i} className="border-t border-gray-100">
                      <td className="px-2 py-1 font-mono">{d.periodoApuracao}</td>
                      <td className="px-2 py-1">{d.tipoOperacao ?? "—"}</td>
                      <td className={`px-2 py-1 ${d.malha ? "text-red-700 font-medium" : ""}`}>
                        {d.malha ?? "—"}
                      </td>
                      <td className="px-2 py-1 font-mono">{d.numeroDas ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
      )}
    </Section>
  );
}
