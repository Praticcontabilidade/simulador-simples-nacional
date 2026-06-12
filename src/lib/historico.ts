import type { SimuladorState } from "../hooks/useSimulador";
import type { StateLP } from "../hooks/useSimuladorLP";

const STORAGE_KEY = "simulador-sn:historico";

export interface ResumoSimulacao {
  totalSN: number;
  totalLP: number;
}

export interface EstadoCompleto {
  simState: SimuladorState & { nomeEmpresa: string };
  stateLP: StateLP;
}

export interface SimulacaoSalva {
  id: string;
  nomeSimulacao: string;
  nomeEmpresa: string;
  dataSalva: string;
  estado: EstadoCompleto;
  resumo: ResumoSimulacao;
}

function lerStorage(): SimulacaoSalva[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SimulacaoSalva[];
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
    id: typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now()),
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
