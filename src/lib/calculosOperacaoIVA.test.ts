import { describe, it, expect } from "vitest";
import {
  calcularOperacaoIVA,
  REGIMES_OPERACAO,
  type RegimeOperacao,
} from "./calculosOperacaoIVA";
import { parametrosReformaPadrao, type ParametrosReforma } from "./calculosReformaHibrido";

const base = {
  valorOperacao: 50_000,
  regime: "padrao" as RegimeOperacao,
  percentualDespesasCreditaveis: 0,
  parametros: parametrosReformaPadrao,
};

describe("regimes da operacao", () => {
  it("tem os quatro regimes com os fatores corretos", () => {
    expect(REGIMES_OPERACAO.padrao.fator).toBe(1);
    expect(REGIMES_OPERACAO.reducao60.fator).toBeCloseTo(0.4, 10);
    expect(REGIMES_OPERACAO.reducao30.fator).toBeCloseTo(0.7, 10);
    expect(REGIMES_OPERACAO.isencao.fator).toBe(0);
  });
});

describe("cenario de aceite: R$ 50.000, padrao, 0% de despesas creditaveis", () => {
  const r = calcularOperacaoIVA(base);

  it("aplica as aliquotas cheias de referencia", () => {
    expect(r.aliquotaIBS).toBeCloseTo(0.177, 10);
    expect(r.aliquotaCBS).toBeCloseTo(0.088, 10);
    expect(r.aliquotaTotal).toBeCloseTo(0.265, 10);
  });

  it("calcula os debitos sobre o valor da operacao", () => {
    expect(r.debitoCBS).toBeCloseTo(4400, 2); // 50000 * 8,8%
    expect(r.debitoIBS).toBeCloseTo(8850, 2); // 50000 * 17,7%
    expect(r.debitoTotal).toBeCloseTo(13250, 2);
  });

  it("sem credito, o valor a recolher e a soma dos debitos", () => {
    expect(r.creditoACompensar).toBe(0);
    expect(r.valorARecolher).toBeCloseTo(r.debitoCBS + r.debitoIBS, 6);
    expect(r.valorARecolher).toBeCloseTo(13250, 2);
  });

  it("compoe a nota fiscal com o destaque cheio", () => {
    expect(r.baseOperacao).toBe(50000);
    expect(r.ibsCbsADestacar).toBeCloseTo(13250, 2);
    expect(r.totalNotaFiscal).toBeCloseTo(63250, 2);
  });
});

describe("credito a compensar", () => {
  it("desconta o percentual informado do total a recolher", () => {
    const r = calcularOperacaoIVA({ ...base, percentualDespesasCreditaveis: 0.4 });
    // credito = 50000 * 40% * 26,5% = 5300
    expect(r.creditoACompensar).toBeCloseTo(5300, 2);
    expect(r.valorARecolher).toBeCloseTo(13250 - 5300, 2);
  });

  it("nao muda o destaque na nota fiscal", () => {
    const semCredito = calcularOperacaoIVA(base);
    const comCredito = calcularOperacaoIVA({ ...base, percentualDespesasCreditaveis: 0.8 });
    expect(comCredito.ibsCbsADestacar).toBeCloseTo(semCredito.ibsCbsADestacar, 6);
    expect(comCredito.totalNotaFiscal).toBeCloseTo(semCredito.totalNotaFiscal, 6);
  });

  it("percentual acima de 100% e limitado a 100%", () => {
    const r = calcularOperacaoIVA({ ...base, percentualDespesasCreditaveis: 5 });
    expect(r.creditoACompensar).toBeCloseTo(r.debitoTotal, 6);
    expect(r.valorARecolher).toBeCloseTo(0, 6);
  });
});

describe("efeito do regime da operacao", () => {
  it("Reducao 60% aplica 40% da aliquota cheia", () => {
    const r = calcularOperacaoIVA({ ...base, regime: "reducao60" });
    expect(r.aliquotaTotal).toBeCloseTo(0.265 * 0.4, 10);
    expect(r.debitoTotal).toBeCloseTo(13250 * 0.4, 2); // 5300
  });

  it("Reducao 30% aplica 70% da aliquota cheia", () => {
    const r = calcularOperacaoIVA({ ...base, regime: "reducao30" });
    expect(r.debitoTotal).toBeCloseTo(13250 * 0.7, 2); // 9275
  });

  it("Isencao zera debitos, credito e destaque na nota", () => {
    const r = calcularOperacaoIVA({ ...base, regime: "isencao", percentualDespesasCreditaveis: 0.5 });
    expect(r.debitoTotal).toBe(0);
    expect(r.creditoACompensar).toBe(0);
    expect(r.valorARecolher).toBe(0);
    expect(r.ibsCbsADestacar).toBe(0);
    expect(r.totalNotaFiscal).toBe(50000); // so a base
  });
});

describe("aliquotas vem dos parametros do modulo Reforma", () => {
  it("acompanha a edicao da aliquota de referencia do IBS", () => {
    const editados: ParametrosReforma = { ...parametrosReformaPadrao, aliquotaIBS: 0.25 };
    const r = calcularOperacaoIVA({ ...base, parametros: editados });
    expect(r.aliquotaIBS).toBeCloseTo(0.25, 10);
    expect(r.debitoIBS).toBeCloseTo(12500, 2); // 50000 * 25%
    expect(r.debitoTotal).toBeCloseTo(12500 + 4400, 2);
  });

  it("a reducao do regime incide sobre a aliquota editada", () => {
    const editados: ParametrosReforma = { ...parametrosReformaPadrao, aliquotaIBS: 0.25 };
    const r = calcularOperacaoIVA({ ...base, parametros: editados, regime: "reducao60" });
    expect(r.aliquotaIBS).toBeCloseTo(0.25 * 0.4, 10);
  });
});

describe("robustez", () => {
  it("valor negativo conta como zero", () => {
    const r = calcularOperacaoIVA({ ...base, valorOperacao: -1000 });
    expect(r.baseOperacao).toBe(0);
    expect(r.debitoTotal).toBe(0);
    expect(r.totalNotaFiscal).toBe(0);
  });

  it("percentual negativo nao gera credito", () => {
    const r = calcularOperacaoIVA({ ...base, percentualDespesasCreditaveis: -0.3 });
    expect(r.creditoACompensar).toBe(0);
    expect(r.valorARecolher).toBeCloseTo(r.debitoTotal, 6);
  });

  it("o total da nota e sempre base mais destaque", () => {
    for (const regime of Object.keys(REGIMES_OPERACAO) as RegimeOperacao[]) {
      const r = calcularOperacaoIVA({ ...base, regime });
      expect(r.totalNotaFiscal).toBeCloseTo(r.baseOperacao + r.ibsCbsADestacar, 6);
    }
  });
});
