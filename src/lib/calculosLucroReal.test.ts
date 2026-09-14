import { describe, it, expect } from "vitest";
import { calcularImpostosLR, calcularLucroReal, parametrosLR } from "./calculosLucroReal";
import { calcularIRPJComAdicional, calcularImpostosLP } from "./calculosLucroPresumido";

const semFolha = {
  cppPatronalProLabore: 0,
  prolaboreLiquido: 0,
  fgts: 0,
  cppPatronalFolha: 0,
  ratOutrasEntidades: 0,
  totalEncargosFunc: 0,
};

describe("calcularIRPJComAdicional (compartilhado com o Lucro Presumido)", () => {
  it("nao aplica adicional quando a base fica no limite de R$ 20.000", () => {
    const r = calcularIRPJComAdicional(20000);
    expect(r.irpjSemAdicional).toBeCloseTo(3000, 2);
    expect(r.irpjAdicional).toBe(0);
    expect(r.irpj).toBeCloseTo(3000, 2);
  });

  it("aplica 10% sobre a parcela que excede R$ 20.000", () => {
    const r = calcularIRPJComAdicional(64000);
    expect(r.irpjSemAdicional).toBeCloseTo(9600, 2);
    expect(r.irpjAdicional).toBeCloseTo(4400, 2);
    expect(r.irpj).toBeCloseTo(14000, 2);
  });

  it("produz o mesmo IRPJ que o bloco do Lucro Presumido para a mesma base", () => {
    const lp = calcularImpostosLP(200000, "servicosGeral", 0, 0);
    const compartilhado = calcularIRPJComAdicional(lp.basePresuncaoIRPJ);
    expect(compartilhado.irpjSemAdicional).toBeCloseTo(lp.irpjSemAdicional, 6);
    expect(compartilhado.irpjAdicional).toBeCloseTo(lp.irpjAdicional, 6);
    expect(compartilhado.irpj).toBeCloseTo(lp.irpj, 6);
  });
});

describe("calcularImpostosLR", () => {
  it("IRPJ/CSLL incidem sobre o lucro apurado, nao sobre presuncao", () => {
    // lucro = 100000 - 60000 = 40000
    const r = calcularImpostosLR(100000, 60000, false, 0, false, 0);
    expect(r.lucroReal).toBeCloseTo(40000, 2);
    expect(r.irpjSemAdicional).toBeCloseTo(6000, 2); // 40000 * 15%
    expect(r.irpjAdicional).toBeCloseTo(2000, 2); // (40000 - 20000) * 10%
    expect(r.irpj).toBeCloseTo(8000, 2);
    expect(r.csll).toBeCloseTo(3600, 2); // 40000 * 9%
  });

  it("nao aplica adicional de IRPJ quando o lucro fica ate R$ 20.000", () => {
    const r = calcularImpostosLR(100000, 85000, false, 0, false, 0);
    expect(r.lucroReal).toBeCloseTo(15000, 2);
    expect(r.irpjAdicional).toBe(0);
    expect(r.irpj).toBeCloseTo(2250, 2);
  });

  it("PIS/COFINS nao cumulativos com credito sobre as despesas", () => {
    const r = calcularImpostosLR(100000, 60000, false, 0, false, 0);
    expect(r.pisDebito).toBeCloseTo(1650, 2); // 100000 * 1,65%
    expect(r.pisCredito).toBeCloseTo(990, 2); // 60000 * 1,65%
    expect(r.pis).toBeCloseTo(660, 2);
    expect(r.cofinsDebito).toBeCloseTo(7600, 2); // 100000 * 7,6%
    expect(r.cofinsCredito).toBeCloseTo(4560, 2); // 60000 * 7,6%
    expect(r.cofins).toBeCloseTo(3040, 2);
  });

  it("sem despesas, PIS/COFINS equivalem ao debito cheio", () => {
    const r = calcularImpostosLR(100000, 0, false, 0, false, 0);
    expect(r.pisCredito).toBe(0);
    expect(r.pis).toBeCloseTo(100000 * parametrosLR.pisNaoCumulativo, 2);
    expect(r.cofins).toBeCloseTo(100000 * parametrosLR.cofinsNaoCumulativo, 2);
  });

  it("prejuizo fiscal zera IRPJ/CSLL e nao gera imposto negativo", () => {
    const r = calcularImpostosLR(100000, 130000, false, 0, false, 0);
    expect(r.lucroReal).toBe(0);
    expect(r.prejuizoFiscal).toBeCloseTo(30000, 2);
    expect(r.irpj).toBe(0);
    expect(r.csll).toBe(0);
    // credito maior que o debito nao vira restituicao no mes
    expect(r.pis).toBe(0);
    expect(r.cofins).toBe(0);
    expect(r.totalImpostos).toBe(0);
  });

  it("ISS incide sobre o faturamento bruto apenas quando a atividade incide ISS", () => {
    const comISS = calcularImpostosLR(100000, 0, false, 0, true, 5);
    expect(comISS.iss).toBeCloseTo(5000, 2);
    const semISS = calcularImpostosLR(100000, 0, false, 0, false, 5);
    expect(semISS.iss).toBe(0);
  });

  it("ICMS incide sobre o faturamento bruto apenas quando a atividade incide ICMS", () => {
    const comICMS = calcularImpostosLR(100000, 0, true, 18, false, 0);
    expect(comICMS.icms).toBeCloseTo(18000, 2);
    const semICMS = calcularImpostosLR(100000, 0, false, 18, false, 0);
    expect(semICMS.icms).toBe(0);
  });

  it("ICMS entra no total de tributos do mes", () => {
    const comICMS = calcularImpostosLR(100000, 60000, true, 18, false, 0);
    const semICMS = calcularImpostosLR(100000, 60000, false, 0, false, 0);
    expect(comICMS.totalImpostos - semICMS.totalImpostos).toBeCloseTo(18000, 2);
  });

  it("ICMS usa o mesmo tratamento do bloco do Lucro Presumido (percentual sobre o bruto)", () => {
    const lr = calcularImpostosLR(250000, 100000, true, 18, false, 0);
    const lp = calcularImpostosLP(250000, "comercioIndustria", 18, 0);
    expect(lr.icms).toBeCloseTo(lp.icms, 6);
  });

  it("total de impostos e a soma das parcelas", () => {
    const r = calcularImpostosLR(300000, 120000, false, 0, true, 5);
    expect(r.totalImpostos).toBeCloseTo(r.irpj + r.csll + r.pis + r.cofins + r.icms + r.iss, 6);
  });
});

describe("calcularLucroReal", () => {
  it("soma tributos e encargos de folha ja apurados nos blocos 6 e 7", () => {
    const r = calcularLucroReal({
      faturamentoMes: 100000,
      despesasDedutiveis: 60000,
      incideICMS: false,
      aliquotaICMSPct: 0,
      incideISS: true,
      aliquotaISSPct: 5,
      cppPatronalProLabore: 2000,
      prolaboreLiquido: 8900,
      fgts: 2400,
      cppPatronalFolha: 6000,
      ratOutrasEntidades: 2340,
      totalEncargosFunc: 10740,
    });
    expect(r.totalTributosEncargos).toBeCloseTo(r.impostos.totalImpostos + 2000 + 10740, 6);
    // encargos sao repassados, nao recalculados
    expect(r.fgts).toBe(2400);
    expect(r.cppPatronalFolha).toBe(6000);
    expect(r.ratOutrasEntidades).toBe(2340);
    expect(r.prolaboreLiquido).toBe(8900);
  });

  it("carga tributaria efetiva e o total sobre o faturamento", () => {
    const r = calcularLucroReal({
      faturamentoMes: 100000,
      despesasDedutiveis: 60000,
      incideICMS: false,
      aliquotaICMSPct: 0,
      incideISS: false,
      aliquotaISSPct: 0,
      ...semFolha,
    });
    expect(r.cargaTributariaEfetiva).toBeCloseTo(r.totalTributosEncargos / 100000, 8);
  });

  it("faturamento zero nao divide por zero", () => {
    const r = calcularLucroReal({
      faturamentoMes: 0,
      despesasDedutiveis: 0,
      incideICMS: false,
      aliquotaICMSPct: 0,
      incideISS: true,
      aliquotaISSPct: 5,
      ...semFolha,
    });
    expect(r.totalTributosEncargos).toBe(0);
    expect(r.cargaTributariaEfetiva).toBe(0);
  });

  it("aumentar as despesas dedutiveis reduz o custo total do regime", () => {
    const base = {
      faturamentoMes: 300000,
      incideICMS: false,
      aliquotaICMSPct: 0,
      incideISS: true,
      aliquotaISSPct: 5,
      ...semFolha,
    };
    const semDespesas = calcularLucroReal({ ...base, despesasDedutiveis: 0 });
    const comDespesas = calcularLucroReal({ ...base, despesasDedutiveis: 150000 });
    expect(comDespesas.totalTributosEncargos).toBeLessThan(semDespesas.totalTributosEncargos);
  });
});
