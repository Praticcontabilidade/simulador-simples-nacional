import { describe, it, expect } from "vitest";
import {
  calcularCreditos,
  creditaveisPadrao,
  aliquotaCreditoLucroReal,
  CATEGORIAS_DESPESA,
  REGIMES_CREDITO,
} from "./calculosCreditos";
import {
  aliquotaReferenciaIVA,
  parametrosReformaPadrao,
  type ParametrosReforma,
} from "./calculosReformaHibrido";

/** Cenario de teste: R$ 8.500,00 distribuidos nas nove categorias. */
const despesas8500: Record<string, number> = {
  aluguel: 3000,
  energiaEletrica: 800,
  servicosTI: 1200,
  consultorias: 1500,
  freteTransporte: 600,
  materialEscritorio: 250,
  telefoniaInternet: 400,
  manutencaoEquipamentos: 500,
  outras: 250,
};

describe("catalogo de categorias", () => {
  it("tem as nove categorias pedidas, com ids unicos", () => {
    expect(CATEGORIAS_DESPESA).toHaveLength(9);
    const ids = CATEGORIAS_DESPESA.map((c) => c.id);
    expect(new Set(ids).size).toBe(9);
  });

  it("o cenario de teste soma R$ 8.500,00", () => {
    const soma = Object.values(despesas8500).reduce((a, b) => a + b, 0);
    expect(soma).toBe(8500);
  });

  it("cobre os tres regimes atuais", () => {
    expect(Object.keys(REGIMES_CREDITO).sort()).toEqual(["presumido", "real", "simples"]);
  });
});

describe("aliquota do IVA vem do modulo da Reforma", () => {
  it("usa a soma de IBS + CBS dos parametros (26,5% no padrao)", () => {
    const r = calcularCreditos(despesas8500, "simples", parametrosReformaPadrao);
    expect(r.aliquotaIVA).toBeCloseTo(0.265, 10);
    expect(r.aliquotaIVA).toBeCloseTo(aliquotaReferenciaIVA(parametrosReformaPadrao), 10);
  });

  it("acompanha a edicao da aliquota de referencia do IBS", () => {
    const editados: ParametrosReforma = { ...parametrosReformaPadrao, aliquotaIBS: 0.2 };
    const r = calcularCreditos(despesas8500, "simples", editados);
    expect(r.aliquotaIVA).toBeCloseTo(0.288, 10); // 0,20 + 0,088
    expect(r.totalCreditoIVA).toBeCloseTo(8500 * 0.288, 6);
  });
});

describe("credito hoje por regime", () => {
  it("Simples Nacional nao gera credito em nenhuma categoria", () => {
    const r = calcularCreditos(despesas8500, "simples", parametrosReformaPadrao);
    expect(r.aliquotaCreditoHoje).toBe(0);
    expect(r.totalCreditoHoje).toBe(0);
    expect(r.linhas.every((l) => l.creditoHoje === 0)).toBe(true);
  });

  it("Lucro Presumido tambem nao gera credito (PIS/COFINS cumulativos)", () => {
    const r = calcularCreditos(despesas8500, "presumido", parametrosReformaPadrao);
    expect(r.aliquotaCreditoHoje).toBe(0);
    expect(r.totalCreditoHoje).toBe(0);
  });

  it("Lucro Real gera 9,25% apenas nas categorias creditaveis", () => {
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao);
    expect(r.aliquotaCreditoHoje).toBeCloseTo(0.0925, 10);
    // aluguel 3000 + energia 800 + frete 600 + manutencao 500 = 4900
    expect(r.totalCreditoHoje).toBeCloseTo(4900 * 0.0925, 6); // 453,25
    const consultorias = r.linhas.find((l) => l.categoria.id === "consultorias")!;
    expect(consultorias.creditoHoje).toBe(0);
    const aluguel = r.linhas.find((l) => l.categoria.id === "aluguel")!;
    expect(aluguel.creditoHoje).toBeCloseTo(277.5, 6);
  });

  it("a aliquota do Lucro Real e a soma de PIS/COFINS nao cumulativos", () => {
    expect(aliquotaCreditoLucroReal()).toBeCloseTo(0.0925, 10);
  });
});

describe("cenario de R$ 8.500 — aritmetica dos totais", () => {
  it("Simples: credito no IVA e 26,5% de tudo e a economia anual e 12x a diferenca", () => {
    const r = calcularCreditos(despesas8500, "simples", parametrosReformaPadrao);
    expect(r.totalDespesas).toBe(8500);
    expect(r.totalCreditoIVA).toBeCloseTo(2252.5, 6); // 8500 * 26,5%
    expect(r.diferencaMensal).toBeCloseTo(2252.5, 6);
    expect(r.economiaAnual).toBeCloseTo(27030, 6); // 2252,50 * 12
  });

  it("Lucro Real: a economia desconta o credito ja existente", () => {
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao);
    expect(r.totalCreditoIVA).toBeCloseTo(2252.5, 6);
    expect(r.totalCreditoHoje).toBeCloseTo(453.25, 6);
    expect(r.diferencaMensal).toBeCloseTo(1799.25, 6);
    expect(r.economiaAnual).toBeCloseTo(21591, 6); // 1799,25 * 12
  });

  it("os totais sao a soma das linhas e a economia e 12x a diferenca", () => {
    for (const regime of ["simples", "presumido", "real"] as const) {
      const r = calcularCreditos(despesas8500, regime, parametrosReformaPadrao);
      const somaIVA = r.linhas.reduce((a, l) => a + l.creditoIVA, 0);
      const somaHoje = r.linhas.reduce((a, l) => a + l.creditoHoje, 0);
      expect(r.totalCreditoIVA).toBeCloseTo(somaIVA, 8);
      expect(r.totalCreditoHoje).toBeCloseTo(somaHoje, 8);
      expect(r.economiaAnual).toBeCloseTo((r.totalCreditoIVA - r.totalCreditoHoje) * 12, 8);
    }
  });
});

describe("categorias creditaveis editaveis (Lucro Real)", () => {
  it("marcar TODAS as categorias credita 9,25% sobre o total", () => {
    const todas = Object.fromEntries(CATEGORIAS_DESPESA.map((c) => [c.id, true]));
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao, todas);
    expect(r.totalCreditoHoje).toBeCloseTo(8500 * 0.0925, 6); // 786,25
    expect(r.linhas.every((l) => l.creditavelHoje)).toBe(true);
    expect(r.diferencaMensal).toBeCloseTo(2252.5 - 786.25, 6);
    expect(r.economiaAnual).toBeCloseTo((2252.5 - 786.25) * 12, 6);
  });

  it("desmarcar todas zera o credito de hoje mesmo no Lucro Real", () => {
    const nenhuma = Object.fromEntries(CATEGORIAS_DESPESA.map((c) => [c.id, false]));
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao, nenhuma);
    expect(r.totalCreditoHoje).toBe(0);
    expect(r.economiaAnual).toBeCloseTo(2252.5 * 12, 6);
  });

  it("marcar uma categoria avulsa soma so aquela linha", () => {
    const padrao = creditaveisPadrao();
    const comConsultorias = { ...padrao, consultorias: true };
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao, comConsultorias);
    // padrao 4900 + consultorias 1500 = 6400
    expect(r.totalCreditoHoje).toBeCloseTo(6400 * 0.0925, 6);
  });

  it("categoria ausente do mapa cai no padrao do catalogo", () => {
    const parcial = { consultorias: true }; // sem as demais chaves
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao, parcial);
    const aluguel = r.linhas.find((l) => l.categoria.id === "aluguel")!;
    expect(aluguel.creditavelHoje).toBe(true); // padrao do catalogo
    const ti = r.linhas.find((l) => l.categoria.id === "servicosTI")!;
    expect(ti.creditavelHoje).toBe(false);
  });

  it("a marcacao nao afeta Simples nem Presumido", () => {
    const todas = Object.fromEntries(CATEGORIAS_DESPESA.map((c) => [c.id, true]));
    for (const regime of ["simples", "presumido"] as const) {
      const r = calcularCreditos(despesas8500, regime, parametrosReformaPadrao, todas);
      expect(r.totalCreditoHoje).toBe(0);
    }
  });

  it("creditaveisPadrao reflete o catalogo", () => {
    const padrao = creditaveisPadrao();
    expect(padrao.aluguel).toBe(true);
    expect(padrao.consultorias).toBe(false);
    expect(Object.keys(padrao)).toHaveLength(9);
  });
});

describe("robustez", () => {
  it("categorias ausentes ou negativas contam como zero", () => {
    const r = calcularCreditos({ aluguel: -500 }, "real", parametrosReformaPadrao);
    expect(r.totalDespesas).toBe(0);
    expect(r.totalCreditoIVA).toBe(0);
    expect(r.economiaAnual).toBe(0);
    expect(r.linhas).toHaveLength(9);
  });

  it("sem despesas, nao ha economia", () => {
    const r = calcularCreditos({}, "simples", parametrosReformaPadrao);
    expect(r.totalCreditoHoje).toBe(0);
    expect(r.totalCreditoIVA).toBe(0);
    expect(r.diferencaMensal).toBe(0);
    expect(r.economiaAnual).toBe(0);
  });

  it("no IVA toda categoria gera credito, inclusive as nao creditaveis hoje", () => {
    const r = calcularCreditos(despesas8500, "real", parametrosReformaPadrao);
    const naoCreditaveisHoje = r.linhas.filter((l) => !l.categoria.geraCreditoLucroReal);
    expect(naoCreditaveisHoje.length).toBeGreaterThan(0);
    expect(naoCreditaveisHoje.every((l) => l.creditoIVA > 0)).toBe(true);
    expect(naoCreditaveisHoje.every((l) => l.creditoHoje === 0)).toBe(true);
  });
});
