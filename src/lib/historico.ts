import type { SimuladorState } from "../hooks/useSimulador";
import type { StateLP } from "../hooks/useSimuladorLP";
import type { StateLR } from "../hooks/useSimuladorLR";
import type { StateCreditos } from "../hooks/useSimuladorCreditos";
import type { Anexo } from "./calculos";
import type { Recomendacao } from "./calculosReformaHibrido";
import type { InputDiagnostico, ResultadoDiagnostico } from "./diagnosticoReverso";

const STORAGE_KEY = "simulador-sn:historico";

export type TipoSimulacao = "comparativo" | "diagnosticoReverso";

export interface ResumoSimulacao {
  totalSN: number;
  totalLP: number;
  /** Opcional: registros anteriores ao modulo do Lucro Real nao possuem o campo. */
  totalLR?: number;
}

export interface ResumoDiagnostico {
  anexo: Anexo;
  faixa: number | null;
  rbt12Estimado: number | null;
  aliquotaEfetiva: number | null;
}

/** Módulo da Reforma Tributária — ausente em simulações salvas antes dele existir. */
export interface EstadoReforma {
  comprasInsumosMes: number;
  percentualB2B: number;
  redutorSetorial: number;
  recomendacao: Recomendacao;
  vantagemLiquida: number;
}

export interface EstadoCompleto {
  /**
   * Simulações salvas antes da criação de um campo não o têm no JSON do
   * localStorage, por isso os campos novos entram como opcionais. Ao carregar,
   * `carregarEstado` completa o que falta com os padrões.
   */
  simState: Omit<SimuladorState,
    "sublimite" | "rbaa" | "aliquotaIssMunicipal" | "aliquotaIcmsEstadual" | "incluirEncargosFatorR"
  > & { nomeEmpresa: string } & Partial<
    Pick<SimuladorState,
      "sublimite" | "rbaa" | "aliquotaIssMunicipal" | "aliquotaIcmsEstadual" | "incluirEncargosFatorR"
    >
  >;
  stateLP: StateLP;
  /** Opcional: registros anteriores ao módulo do Lucro Real não possuem o campo. */
  stateLR?: StateLR;
  /** Opcional: registros anteriores ao módulo de créditos não possuem o campo. */
  creditos?: StateCreditos;
  /** Opcional: registros anteriores a este módulo não possuem o campo. */
  reforma?: EstadoReforma;
}

export interface EstadoDiagnostico {
  input: InputDiagnostico;
  resultado: ResultadoDiagnostico;
}

export interface SimulacaoSalva {
  id: string;
  /** Ausente em registros salvos antes deste campo existir — tratar como "comparativo". */
  tipo?: TipoSimulacao;
  nomeSimulacao: string;
  nomeEmpresa: string;
  dataSalva: string;
  estado: EstadoCompleto | EstadoDiagnostico;
  resumo: ResumoSimulacao | ResumoDiagnostico;
}

function gerarId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now());
}

function lerStorage(): SimulacaoSalva[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const lista = JSON.parse(raw) as SimulacaoSalva[];
    // Compatibilidade: registros salvos antes do campo "tipo" existir
    return lista.map((s) => ({ ...s, tipo: s.tipo ?? "comparativo" }));
  } catch {
    return [];
  }
}

function gravarStorage(lista: SimulacaoSalva[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
}

export function salvarSimulacao(
  nomeSimulacao: string,
  estado: EstadoCompleto,
  resumo: ResumoSimulacao
): SimulacaoSalva {
  const nova: SimulacaoSalva = {
    id: gerarId(),
    tipo: "comparativo",
    nomeSimulacao,
    nomeEmpresa: estado.simState.nomeEmpresa,
    dataSalva: new Date().toISOString(),
    estado,
    resumo,
  };
  const lista = lerStorage();
  lista.unshift(nova);
  gravarStorage(lista);
  return nova;
}

export function salvarDiagnostico(
  nomeSimulacao: string,
  nomeEmpresa: string,
  estado: EstadoDiagnostico,
  resumo: ResumoDiagnostico
): SimulacaoSalva {
  const nova: SimulacaoSalva = {
    id: gerarId(),
    tipo: "diagnosticoReverso",
    nomeSimulacao,
    nomeEmpresa,
    dataSalva: new Date().toISOString(),
    estado,
    resumo,
  };
  const lista = lerStorage();
  lista.unshift(nova);
  gravarStorage(lista);
  return nova;
}

export function listarSimulacoes(): SimulacaoSalva[] {
  return lerStorage().sort(
    (a, b) => new Date(b.dataSalva).getTime() - new Date(a.dataSalva).getTime()
  );
}

export function carregarSimulacao(id: string): SimulacaoSalva | null {
  const lista = lerStorage();
  return lista.find((s) => s.id === id) ?? null;
}

export function excluirSimulacao(id: string): void {
  const lista = lerStorage().filter((s) => s.id !== id);
  gravarStorage(lista);
}

export function limparHistorico(): void {
  localStorage.removeItem(STORAGE_KEY);
}
