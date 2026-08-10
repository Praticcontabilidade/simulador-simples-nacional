import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  salvarSimulacao,
  salvarDiagnostico,
  listarSimulacoes,
  carregarSimulacao,
  excluirSimulacao,
  limparHistorico,
} from "./historico";
import type {
  EstadoCompleto,
  ResumoSimulacao,
  EstadoDiagnostico,
  ResumoDiagnostico,
  EstadoReforma,
} from "./historico";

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
    const estado = carregada?.estado as EstadoCompleto | undefined;
    const resumo = carregada?.resumo as ResumoSimulacao | undefined;
    expect(estado?.simState.faturamentoMes).toBe(15000);
    expect(estado?.stateLP.aliquotaISSPct).toBe(3);
    expect(resumo?.totalSN).toBe(1200);
  });

  it("marca tipo 'comparativo' por padrão", () => {
    const salva = salvarSimulacao("Cenário D", estadoBase, resumoBase);
    expect(salva.tipo).toBe("comparativo");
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

describe("salvarDiagnostico", () => {
  const estadoDiag: EstadoDiagnostico = {
    input: { anexo: "I", situacao: "estabelecida", modo: "A", dasValor: 1200 },
    resultado: {
      sucesso: true,
      faixaIdentificada: {
        faixa: 1, de: 0, ate: 180000, aliquotaNominal: 0.04, parcelaDeduzir: 0,
        irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.415, icms: 0.34, iss: 0, ipi: 0,
      },
      rbt12Estimado: 360000,
      rbt12IndeterminadoNaFaixa1: false,
      aliquotaEfetiva: 0.04,
      faturamentoMesEstimado: 30000,
      distanciaProximaFaixa: 0,
      premissa: "estavel",
      alertaLimite: null,
    },
  };
  const resumoDiag: ResumoDiagnostico = { anexo: "I", faixa: 1, rbt12Estimado: 360000, aliquotaEfetiva: 0.04 };

  it("salva com tipo 'diagnosticoReverso' e retorna o registro", () => {
    const s = salvarDiagnostico("Diagnóstico maio", "Empresa X", estadoDiag, resumoDiag);
    expect(s.tipo).toBe("diagnosticoReverso");
    expect(s.nomeEmpresa).toBe("Empresa X");
  });

  it("aparece junto com simulações comparativas na listagem", () => {
    salvarSimulacao("Comparativo", estadoBase, resumoBase);
    salvarDiagnostico("Diagnóstico", "Empresa Y", estadoDiag, resumoDiag);
    const lista = listarSimulacoes();
    expect(lista).toHaveLength(2);
    expect(lista.filter((s) => s.tipo === "diagnosticoReverso")).toHaveLength(1);
  });

  it("preserva o input e resultado do diagnóstico ao carregar", () => {
    const salvo = salvarDiagnostico("Diagnóstico Z", "Empresa Z", estadoDiag, resumoDiag);
    const carregado = carregarSimulacao(salvo.id);
    const estado = carregado?.estado as EstadoDiagnostico | undefined;
    expect(estado?.input.dasValor).toBe(1200);
    expect(estado?.resultado.rbt12Estimado).toBe(360000);
  });
});

describe("compatibilidade retroativa (registros salvos antes do campo 'tipo')", () => {
  it("trata registros sem 'tipo' como 'comparativo' ao listar", () => {
    const registroAntigo = {
      id: "antigo-1",
      nomeSimulacao: "Simulação Antiga",
      nomeEmpresa: "Empresa Antiga",
      dataSalva: new Date().toISOString(),
      estado: estadoBase,
      resumo: resumoBase,
      // sem campo "tipo" — simula dado salvo antes desta feature existir
    };
    store["simulador-sn:historico"] = JSON.stringify([registroAntigo]);
    const lista = listarSimulacoes();
    expect(lista).toHaveLength(1);
    expect(lista[0].tipo).toBe("comparativo");
  });
});

describe("módulo da Reforma Tributária no histórico", () => {
  const estadoReforma: EstadoReforma = {
    comprasInsumosMes: 200_000,
    percentualB2B: 0.85,
    redutorSetorial: 0,
    recomendacao: "HIBRIDO_CREDITO",
    vantagemLiquida: 19_057.21,
  };

  it("persiste e recupera o campo 'reforma' quando ele existe", () => {
    const salva = salvarSimulacao(
      "Com reforma",
      { ...estadoBase, reforma: estadoReforma },
      resumoBase
    );
    const estado = carregarSimulacao(salva.id)?.estado as EstadoCompleto | undefined;
    expect(estado?.reforma?.percentualB2B).toBe(0.85);
    expect(estado?.reforma?.recomendacao).toBe("HIBRIDO_CREDITO");
    expect(estado?.reforma?.vantagemLiquida).toBeCloseTo(19_057.21, 2);
  });

  it("abre registro antigo (sem o campo 'reforma') sem quebrar, tratando-o como ausente", () => {
    const registroAntigo = {
      id: "antigo-sem-reforma",
      tipo: "comparativo",
      nomeSimulacao: "Simulação anterior à Reforma",
      nomeEmpresa: "Empresa Antiga",
      dataSalva: new Date().toISOString(),
      estado: estadoBase, // estadoBase não possui a chave "reforma"
      resumo: resumoBase,
    };
    store["simulador-sn:historico"] = JSON.stringify([registroAntigo]);

    expect(() => listarSimulacoes()).not.toThrow();
    const carregada = carregarSimulacao("antigo-sem-reforma");
    expect(carregada).not.toBeNull();

    const estado = carregada?.estado as EstadoCompleto;
    expect(estado.reforma).toBeUndefined();
    // O restante do estado continua íntegro e utilizável
    expect(estado.simState.faturamentoMes).toBe(15000);
    expect(estado.stateLP.aliquotaISSPct).toBe(3);
  });

  it("registro antigo alimenta a aba da Reforma com o estado inicial zerado", () => {
    const registroAntigo = {
      id: "antigo-2",
      tipo: "comparativo",
      nomeSimulacao: "Antiga",
      nomeEmpresa: "Empresa",
      dataSalva: new Date().toISOString(),
      estado: estadoBase,
      resumo: resumoBase,
    };
    store["simulador-sn:historico"] = JSON.stringify([registroAntigo]);
    const estado = carregarSimulacao("antigo-2")?.estado as EstadoCompleto;

    // Mesma normalização aplicada por carregarEstadoReforma no hook
    const zerado = { comprasInsumosMes: 0, percentualB2B: 0, redutorSetorial: 0 };
    const aplicado = { ...zerado, ...(estado.reforma ?? {}) };
    expect(aplicado).toEqual(zerado);
  });
});
