import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  salvarSimulacao,
  listarSimulacoes,
  carregarSimulacao,
  excluirSimulacao,
  limparHistorico,
} from "./historico";
import type { EstadoCompleto, ResumoSimulacao } from "./historico";

// Simple localStorage mock
const store: Record<string, string> = {};
const localStorageMock = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => { store[key] = value; },
  removeItem: (key: string) => { delete store[key]; },
  clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
};

vi.stubGlobal("localStorage", localStorageMock);

const estadoBase: EstadoCompleto = {
  simState: {
    nomeEmpresa: "Empresa Teste",
    anexo: "I",
    dataInicio: "2024-01",
    mesReferencia: "2025-06",
    faturamento12Meses: Array(12).fill(10000),
    faturamentoMes: 15000,
    retencaoPisCofins: false,
    substituicaoIcmsIss: false,
    pagaProLabore: true,
    socios: [3000],
    temFuncionarios: false,
    qtdFuncionarios: 0,
    folhaPagamento: 0,
    folhaProLabore12: 0,
    fatorRAuto: true,
    crescimentoPctMensal: 0,
  },
  stateLP: {
    atividade: "servicosGeral",
    aliquotaICMSPct: 0,
    aliquotaISSPct: 3,
  },
};

const resumoBase: ResumoSimulacao = { totalSN: 1200, totalLP: 2400 };

beforeEach(() => {
  localStorageMock.clear();
});

describe("salvarSimulacao", () => {
  it("salva e retorna a simulacao com id e dataSalva", () => {
    const s = salvarSimulacao("Cenário A", estadoBase, resumoBase);
    expect(s.id).toBeTruthy();
    expect(s.nomeSimulacao).toBe("Cenário A");
    expect(s.nomeEmpresa).toBe("Empresa Teste");
    expect(s.dataSalva).toBeTruthy();
  });

  it("acumula multiplas simulacoes", () => {
    salvarSimulacao("Sim 1", estadoBase, resumoBase);
    salvarSimulacao("Sim 2", estadoBase, resumoBase);
    const lista = listarSimulacoes();
    expect(lista).toHaveLength(2);
  });
});

describe("listarSimulacoes", () => {
  it("retorna array vazio quando nao ha nada salvo", () => {
    expect(listarSimulacoes()).toEqual([]);
  });

  it("ordena da mais recente para a mais antiga", () => {
    salvarSimulacao("Antiga", estadoBase, resumoBase);
    salvarSimulacao("Nova", estadoBase, resumoBase);
    const lista = listarSimulacoes();
    expect(lista[0].nomeSimulacao).toBe("Nova");
    expect(lista[1].nomeSimulacao).toBe("Antiga");
  });
});

describe("carregarSimulacao", () => {
  it("retorna a simulacao pelo id correto", () => {
    const salva = salvarSimulacao("Cenário B", estadoBase, resumoBase);
    const carregada = carregarSimulacao(salva.id);
    expect(carregada).not.toBeNull();
    expect(carregada?.nomeSimulacao).toBe("Cenário B");
  });

  it("retorna null para id inexistente", () => {
    expect(carregarSimulacao("id-que-nao-existe")).toBeNull();
  });

  it("preserva o estado completo ao carregar", () => {
    const salva = salvarSimulacao("Cenário C", estadoBase, resumoBase);
    const carregada = carregarSimulacao(salva.id);
    expect(carregada?.estado.simState.faturamentoMes).toBe(15000);
    expect(carregada?.estado.stateLP.aliquotaISSPct).toBe(3);
    expect(carregada?.resumo.totalSN).toBe(1200);
  });
});

describe("excluirSimulacao", () => {
  it("remove a simulacao pelo id", () => {
    const salva = salvarSimulacao("Para excluir", estadoBase, resumoBase);
    excluirSimulacao(salva.id);
    expect(carregarSimulacao(salva.id)).toBeNull();
    expect(listarSimulacoes()).toHaveLength(0);
  });

  it("nao afeta outras simulacoes ao excluir uma", () => {
    salvarSimulacao("Fica", estadoBase, resumoBase);
    const excluir = salvarSimulacao("Sai", estadoBase, resumoBase);
    excluirSimulacao(excluir.id);
    const lista = listarSimulacoes();
    expect(lista).toHaveLength(1);
    expect(lista[0].nomeSimulacao).toBe("Fica");
  });
});

describe("limparHistorico", () => {
  it("remove todas as simulacoes", () => {
    salvarSimulacao("A", estadoBase, resumoBase);
    salvarSimulacao("B", estadoBase, resumoBase);
    limparHistorico();
    expect(listarSimulacoes()).toEqual([]);
  });
});

describe("localStorage vazio / corrompido", () => {
  it("listar retorna array vazio quando chave nao existe", () => {
    expect(listarSimulacoes()).toEqual([]);
  });

  it("nao quebra quando localStorage tem JSON invalido", () => {
    store["simulador-sn:historico"] = "{ INVALIDO }}}";
    expect(() => listarSimulacoes()).not.toThrow();
    expect(listarSimulacoes()).toEqual([]);
  });
});
