import { describe, it, expect } from "vitest";
import {
  simularProLabore,
  distribuirProLabore,
  anexoPeloFatorR,
  dasDoAnexo,
  type EntradaSimulacaoProLabore,
} from "./simulacaoProLabore";

/** RBT12 R$ 3,6 mi, R$ 300 mil/mes, folha de R$ 30 mil, 1 socio com R$ 10 mil. */
const base: EntradaSimulacaoProLabore = {
  rbt12: 3_600_000,
  faturamentoMes: 300_000,
  folhaFuncionariosMes: 30_000,
  prolaboreAtualPorSocio: [10_000],
  prolaboreSimuladoTotal: 10_000,
};

describe("distribuirProLabore", () => {
  it("mantem a proporcao atual entre os socios", () => {
    expect(distribuirProLabore([6000, 4000], 20000)).toEqual([12000, 8000]);
  });

  it("divide igualmente quando ninguem recebe hoje", () => {
    expect(distribuirProLabore([0, 0], 10000)).toEqual([5000, 5000]);
  });

  it("sem socios cadastrados, trata como um so", () => {
    expect(distribuirProLabore([], 8000)).toEqual([8000]);
  });
});

describe("anexoPeloFatorR", () => {
  it("28% ou mais vai para o Anexo III", () => {
    expect(anexoPeloFatorR(0.28)).toBe("III");
    expect(anexoPeloFatorR(0.4)).toBe("III");
  });

  it("abaixo de 28% vai para o Anexo V", () => {
    expect(anexoPeloFatorR(0.2799)).toBe("V");
    expect(anexoPeloFatorR(0)).toBe("V");
  });
});

describe("DAS pelos Anexos III e V", () => {
  it("reproduz o DAS do Anexo III do simulador principal", () => {
    expect(dasDoAnexo("III", 3_600_000, 300_000)).toBeCloseTo(52530, 2);
  });

  it("o Anexo V custa mais que o III para a mesma receita", () => {
    expect(dasDoAnexo("V", 3_600_000, 300_000)).toBeGreaterThan(dasDoAnexo("III", 3_600_000, 300_000));
  });
});

describe("cenario de hoje", () => {
  const r = simularProLabore(base);

  it("usa o pro-labore atual mantido por 12 meses", () => {
    expect(r.hoje.folha12).toBeCloseTo((10_000 + 30_000) * 12, 2);
    expect(r.hoje.fatorR).toBeCloseTo(480_000 / 3_600_000, 10);
    expect(r.hoje.anexo).toBe("V");
  });

  it("a carga soma DAS, INSS e IRRF dos socios", () => {
    expect(r.hoje.cargaMensal).toBeCloseTo(r.hoje.das + r.hoje.inssSocios + r.hoje.irrfSocios, 6);
    expect(r.hoje.irrfSocios).toBeCloseTo(1584.88, 2);
  });
});

describe("pro-labore minimo para 28%", () => {
  const r = simularProLabore(base);

  it("e 28% do RBT12 em 12 meses menos a folha de funcionarios", () => {
    // 0,28 x 3.600.000 / 12 - 30.000 = 54.000
    expect(r.prolaboreMinimo28).toBeCloseTo(54_000, 2);
  });

  it("com o minimo, o cenario estabilizado cai no Anexo III", () => {
    const s = simularProLabore({ ...base, prolaboreSimuladoTotal: r.prolaboreMinimo28 });
    expect(s.simulado.fatorR).toBeGreaterThanOrEqual(0.28);
    expect(s.simulado.anexo).toBe("III");
    expect(s.simulado.das).toBeCloseTo(52530, 2);
  });

  it("nao fica negativo quando a folha ja basta", () => {
    const r2 = simularProLabore({ ...base, folhaFuncionariosMes: 200_000 });
    expect(r2.prolaboreMinimo28).toBe(0);
  });
});

describe("transicao mes a mes (janela movel de 12 meses)", () => {
  it("no mes 1 o Fator R ainda e o de hoje", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 100_000 });
    expect(r.transicao).toHaveLength(12);
    expect(r.transicao[0].fatorR).toBeCloseTo(r.hoje.fatorR, 10);
    expect(r.transicao[0].anexo).toBe(r.hoje.anexo);
  });

  it("com o minimo exato, so atinge 28% quando a janela inteira tem o valor novo", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 54_000 });
    expect(r.transicao.every((m) => m.anexo === "V")).toBe(true);
    expect(r.mesQueAtinge28).toBe(13);
  });

  it("com folga acima do minimo, atinge 28% antes", () => {
    // folha do mes k = 40.000 x (13 - k) + 130.000 x (k - 1) >= 1.008.000 -> k >= 7
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 100_000 });
    expect(r.mesQueAtinge28).toBe(7);
    expect(r.transicao[5].anexo).toBe("V");
    expect(r.transicao[6].anexo).toBe("III");
  });

  it("nunca atinge quando o novo valor fica abaixo do minimo", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 20_000 });
    expect(r.mesQueAtinge28).toBeNull();
  });

  it("o Fator R cresce mes a mes quando o pro-labore sobe", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 60_000 });
    for (let i = 1; i < 12; i++) {
      expect(r.transicao[i].fatorR).toBeGreaterThan(r.transicao[i - 1].fatorR);
    }
  });
});

describe("economia", () => {
  it("12 meses e a soma das economias mensais da transicao", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 100_000 });
    const soma = r.transicao.reduce((a, m) => a + m.economia, 0);
    expect(r.economia12Meses).toBeCloseTo(soma, 6);
  });

  it("estabilizada e a diferenca entre as cargas de hoje e do simulado", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 54_000 });
    expect(r.economiaMensalEstabilizada).toBeCloseTo(r.hoje.cargaMensal - r.simulado.cargaMensal, 6);
  });

  it("sem mudanca no pro-labore nao ha economia", () => {
    const r = simularProLabore(base);
    expect(r.economiaMensalEstabilizada).toBeCloseTo(0, 6);
    expect(r.economia12Meses).toBeCloseTo(0, 6);
  });

  it("subir o pro-labore encarece INSS e IRRF ja no mes 1, antes do DAS cair", () => {
    const r = simularProLabore({ ...base, prolaboreSimuladoTotal: 100_000 });
    expect(r.transicao[0].das).toBeCloseTo(r.hoje.das, 6);
    expect(r.transicao[0].economia).toBeLessThan(0);
  });
});

describe("quando compensa subir o pro-labore", () => {
  // Empresa menor: RBT12 R$ 600 mil (R$ 50 mil/mes), sem funcionarios, socio no minimo.
  const pequena: EntradaSimulacaoProLabore = {
    rbt12: 600_000,
    faturamentoMes: 50_000,
    folhaFuncionariosMes: 0,
    prolaboreAtualPorSocio: [1621],
    prolaboreSimuladoTotal: 0,
  };

  it("o minimo para 28% e R$ 14.000", () => {
    expect(simularProLabore(pequena).prolaboreMinimo28).toBeCloseTo(14_000, 2);
  });

  it("a queda do DAS supera o INSS e o IRRF adicionais", () => {
    const r = simularProLabore({ ...pequena, prolaboreSimuladoTotal: 14_000 });
    const quedaDAS = r.hoje.das - r.simulado.das;
    const aumentoRetencoes =
      r.simulado.inssSocios + r.simulado.irrfSocios - (r.hoje.inssSocios + r.hoje.irrfSocios);
    expect(r.hoje.anexo).toBe("V");
    expect(r.simulado.anexo).toBe("III");
    expect(quedaDAS).toBeGreaterThan(aumentoRetencoes);
    expect(r.economiaMensalEstabilizada).toBeGreaterThan(0);
  });
});

describe("robustez", () => {
  it("RBT12 zero nao gera NaN", () => {
    const r = simularProLabore({ ...base, rbt12: 0 });
    expect(r.hoje.fatorR).toBe(0);
    expect(Number.isNaN(r.economia12Meses)).toBe(false);
  });

  it("empresa que nao paga pro-labore hoje divide o valor simulado entre os socios", () => {
    const r = simularProLabore({ ...base, prolaboreAtualPorSocio: [0, 0], prolaboreSimuladoTotal: 10_000 });
    expect(r.hoje.prolaboreMensal).toBe(0);
    expect(r.hoje.inssSocios).toBe(0);
    expect(r.simulado.prolaborePorSocio).toEqual([5000, 5000]);
  });
});
