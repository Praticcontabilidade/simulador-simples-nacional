import { describe, it, expect } from "vitest";
import {
  calcularReformaHibrido,
  b2bMinimoParaCompensar,
  insumosMinimosParaCompensar,
  tabelaSensibilidade,
  parametrosReformaPadrao,
  type EntradaReforma,
  type ParametrosReforma,
} from "./calculosReformaHibrido";

const P = parametrosReformaPadrao;

/** Distribuidora B2B — Anexo I, alto volume de insumos, clientes PJ */
const distribuidoraB2B: EntradaReforma = {
  anexo: "I",
  rbt12: 3_200_000,
  faturamentoMes: 280_000,
  comprasInsumosMes: 200_000,
  percentualB2B: 0.85,
  redutorSetorial: 0,
};

/** Varejo B2C — Anexo I, quase tudo vendido a consumidor final */
const varejoB2C: EntradaReforma = {
  anexo: "I",
  rbt12: 900_000,
  faturamentoMes: 80_000,
  comprasInsumosMes: 55_000,
  percentualB2B: 0.05,
  redutorSetorial: 0,
};

/** Serviço de baixo insumo — Anexo III, B2B alto mas quase nada a creditar */
const servicoBaixoInsumo: EntradaReforma = {
  anexo: "III",
  rbt12: 700_000,
  faturamentoMes: 60_000,
  comprasInsumosMes: 8_000,
  percentualB2B: 0.8,
  redutorSetorial: 0,
};

describe("calcularReformaHibrido — casos de referência", () => {
  it("distribuidora B2B (Anexo I): híbrido compensa pelo crédito repassado", () => {
    const r = calcularReformaHibrido(distribuidoraB2B, P);

    expect(r.aliquotaEfetivaSimples).toBeCloseTo(0.1157, 4);
    expect(r.dasBruto).toBeCloseTo(32_401.25, 2);
    expect(r.ibsCbsEmbutidoNoDAS).toBeCloseTo(16_038.62, 2);
    expect(r.dasReduzido).toBeCloseTo(16_362.63, 2);

    expect(r.debitoIbsCbs).toBeCloseTo(74_200, 2);
    expect(r.creditoIbsCbs).toBeCloseTo(53_000, 2);
    expect(r.ibsCbsARecolher).toBeCloseTo(21_200, 2);
    expect(r.saldoCredorAcumulado).toBe(0);
    expect(r.cargaHibrida).toBeCloseTo(38_062.63, 2);

    expect(r.deltaCargaPropria).toBeCloseTo(5_661.38, 2);
    expect(r.ganhoCreditoAoCliente).toBeCloseTo(58_161.38, 2);
    expect(r.vantagemLiquida).toBeCloseTo(19_057.21, 2);
    expect(r.recomendacao).toBe("HIBRIDO_CREDITO");
  });

  it("varejo B2C (Anexo I): vantagem líquida negativa, manter o DAS", () => {
    const r = calcularReformaHibrido(varejoB2C, P);

    expect(r.dasBruto).toBeCloseTo(6_560, 2);
    expect(r.vantagemLiquida).toBeLessThan(0);
    expect(r.recomendacao).toBe("MANTER_DAS");
  });

  it("serviço de baixo insumo (Anexo III): B2B alto não salva sem crédito de entrada", () => {
    const r = calcularReformaHibrido(servicoBaixoInsumo, P);

    expect(r.dasBruto).toBeCloseTo(6_588, 2);
    expect(r.creditoIbsCbs).toBeCloseTo(2_120, 2);
    expect(r.vantagemLiquida).toBeLessThan(0);
    expect(r.recomendacao).toBe("MANTER_DAS");
  });

  it("caso limítrofe: vantagem negativa mas dentro da faixa de indiferença", () => {
    const limitrofe: EntradaReforma = {
      anexo: "I",
      rbt12: 900_000,
      faturamentoMes: 80_000,
      comprasInsumosMes: 52_000,
      percentualB2B: 0.5,
      redutorSetorial: 0,
    };
    const r = calcularReformaHibrido(limitrofe, P);

    expect(r.cargaHibrida).toBeGreaterThan(r.cargaUnificada);
    expect(r.vantagemLiquida).toBeLessThanOrEqual(0);
    expect(r.vantagemLiquida).toBeGreaterThanOrEqual(-P.faixaLimitrofe * r.cargaUnificada);
    expect(r.vantagemLiquida).toBeCloseTo(-184.6, 2);
    expect(r.recomendacao).toBe("LIMITROFE");
  });
});

describe("redutor setorial", () => {
  it("reduz o débito de saída proporcionalmente e pode gerar saldo credor", () => {
    const comRedutor: EntradaReforma = {
      anexo: "III",
      rbt12: 700_000,
      faturamentoMes: 60_000,
      comprasInsumosMes: 40_000,
      percentualB2B: 0.8,
      redutorSetorial: 0.6,
    };
    const semRedutor = calcularReformaHibrido({ ...comRedutor, redutorSetorial: 0 }, P);
    const r = calcularReformaHibrido(comRedutor, P);

    // Débito cai para 40% do valor sem redutor; a entrada continua à alíquota cheia
    expect(r.aliquotaSaida).toBeCloseTo(0.265 * 0.4, 6);
    expect(r.debitoIbsCbs).toBeCloseTo(semRedutor.debitoIbsCbs * 0.4, 2);
    expect(r.aliquotaEntrada).toBeCloseTo(0.265, 6);
    expect(r.creditoIbsCbs).toBeCloseTo(semRedutor.creditoIbsCbs, 2);

    // Crédito (10.600) supera o débito (6.360) → acumula saldo credor
    expect(r.ibsCbsARecolher).toBe(0);
    expect(r.saldoCredorAcumulado).toBeCloseTo(4_240, 2);
  });
});

describe("guardas numéricas", () => {
  it("faturamento zero não gera NaN, Infinity nem exceção", () => {
    const zerado: EntradaReforma = {
      anexo: "I",
      rbt12: 0,
      faturamentoMes: 0,
      comprasInsumosMes: 0,
      percentualB2B: 0,
      redutorSetorial: 0,
    };
    expect(() => calcularReformaHibrido(zerado, P)).not.toThrow();
    const r = calcularReformaHibrido(zerado, P);

    for (const [chave, valor] of Object.entries(r)) {
      if (typeof valor === "number") {
        expect(Number.isFinite(valor), `${chave} deve ser finito`).toBe(true);
      }
    }
    expect(r.dasBruto).toBe(0);
    expect(r.cargaUnificada).toBe(0);
    expect(r.cargaHibrida).toBe(P.custoConformidadeMensal);
    expect(r.recomendacao).toBe("MANTER_DAS");
  });

  it("normaliza entradas negativas para zero", () => {
    const negativo: EntradaReforma = {
      anexo: "I",
      rbt12: -500_000,
      faturamentoMes: -10_000,
      comprasInsumosMes: -3_000,
      percentualB2B: -0.5,
      redutorSetorial: -1,
    };
    const r = calcularReformaHibrido(negativo, P);
    expect(r.dasBruto).toBe(0);
    expect(r.debitoIbsCbs).toBe(0);
    expect(r.creditoIbsCbs).toBe(0);
    expect(r.ganhoCapturavel).toBe(0);
  });
});

describe("b2bMinimoParaCompensar", () => {
  it("o valor devolvido zera a vantagem líquida (ida e volta)", () => {
    const pe = b2bMinimoParaCompensar(distribuidoraB2B, P);
    expect(pe.atingivel).toBe(true);
    expect(pe.valor).not.toBeNull();

    const r = calcularReformaHibrido(
      { ...distribuidoraB2B, percentualB2B: pe.valor as number },
      P
    );
    expect(r.vantagemLiquida).toBeCloseTo(0, 2);
  });

  it("devolve 0 quando o híbrido já compensa sem nenhum B2B", () => {
    const jaCompensa: EntradaReforma = { ...distribuidoraB2B, comprasInsumosMes: 260_000 };
    expect(calcularReformaHibrido(jaCompensa, P).cargaHibrida).toBeLessThanOrEqual(
      calcularReformaHibrido(jaCompensa, P).cargaUnificada
    );
    const pe = b2bMinimoParaCompensar(jaCompensa, P);
    expect(pe).toEqual({ valor: 0, atingivel: true });
  });

  it("inatingível quando não há ganho de crédito a capturar", () => {
    const semCaptura: ParametrosReforma = { ...P, percentualCapturaCredito: 0 };
    const pe = b2bMinimoParaCompensar(distribuidoraB2B, semCaptura);
    expect(pe.atingivel).toBe(false);
    expect(pe.valor).toBeNull();
    expect(pe.motivo).toBe("sem ganho de crédito a capturar");
  });

  it("inatingível quando nem 100% de B2B compensa", () => {
    const pe = b2bMinimoParaCompensar(servicoBaixoInsumo, P);
    expect(pe.atingivel).toBe(false);
    expect(pe.valor).toBeNull();
    expect(pe.motivo).toBe("não compensa nem com 100% de faturamento B2B");
  });

  it("inatingível quando o redutor derruba o crédito repassado abaixo do embutido no DAS", () => {
    const pe = b2bMinimoParaCompensar({ ...distribuidoraB2B, redutorSetorial: 0.9 }, P);
    expect(pe.atingivel).toBe(false);
    expect(pe.valor).toBeNull();
    expect(pe.motivo).toContain("diminui no regime híbrido");
  });
});

describe("insumosMinimosParaCompensar", () => {
  it("o valor devolvido zera a vantagem líquida (ida e volta)", () => {
    const pe = insumosMinimosParaCompensar(distribuidoraB2B, P);
    expect(pe.atingivel).toBe(true);
    expect(pe.valor).not.toBeNull();

    const r = calcularReformaHibrido(
      { ...distribuidoraB2B, comprasInsumosMes: pe.valor as number },
      P
    );
    expect(r.vantagemLiquida).toBeCloseTo(0, 2);
    // O equilíbrio fica na região sem saldo credor
    expect(r.saldoCredorAcumulado).toBe(0);
  });

  it("devolve 0 quando o híbrido já compensa sem nenhum insumo", () => {
    // Redutor alto: o débito de saída fica abaixo do IBS/CBS já embutido no DAS,
    // então o híbrido reduz a carga própria mesmo sem crédito de entrada.
    const semNecessidade: EntradaReforma = {
      ...distribuidoraB2B,
      comprasInsumosMes: 0,
      percentualB2B: 1,
      redutorSetorial: 0.9,
    };
    expect(calcularReformaHibrido(semNecessidade, P).recomendacao).toBe("HIBRIDO_CARGA");
    const pe = insumosMinimosParaCompensar(semNecessidade, P);
    expect(pe).toEqual({ valor: 0, atingivel: true });
  });

  it("inatingível quando o equilíbrio exigiria crédito superior ao débito", () => {
    const micro: EntradaReforma = {
      anexo: "I",
      rbt12: 900_000,
      faturamentoMes: 5_000,
      comprasInsumosMes: 0,
      percentualB2B: 0,
      redutorSetorial: 0,
    };
    const pe = insumosMinimosParaCompensar(micro, P);
    expect(pe.atingivel).toBe(false);
    expect(pe.valor).toBeNull();
    expect(pe.motivo).toBe("exigiria crédito superior ao débito — acumularia saldo credor");
  });
});

describe("alertaLimiteRBT12", () => {
  it("não dispara em R$ 3,6 milhões", () => {
    const r = calcularReformaHibrido({ ...distribuidoraB2B, rbt12: 3_600_000 }, P);
    expect(r.alertaLimiteRBT12).toBe(false);
  });

  it("dispara acima de R$ 3,6 milhões", () => {
    const r = calcularReformaHibrido({ ...distribuidoraB2B, rbt12: 3_700_000 }, P);
    expect(r.alertaLimiteRBT12).toBe(true);
  });
});

describe("tabelaSensibilidade", () => {
  it("varre 0/25/50/75/100% de B2B", () => {
    const linhas = tabelaSensibilidade(distribuidoraB2B, P);
    expect(linhas.map((l) => l.percentualB2B)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it("é consistente com calcularReformaHibrido em cada linha", () => {
    for (const linha of tabelaSensibilidade(distribuidoraB2B, P)) {
      const r = calcularReformaHibrido(
        { ...distribuidoraB2B, percentualB2B: linha.percentualB2B },
        P
      );
      expect(linha.vantagemLiquida).toBeCloseTo(r.vantagemLiquida, 6);
      expect(linha.recomendacao).toBe(r.recomendacao);
    }
  });

  it("100% B2B nunca é pior que 0% quando há ganho de crédito positivo", () => {
    for (const entrada of [distribuidoraB2B, varejoB2C, servicoBaixoInsumo]) {
      const r = calcularReformaHibrido(entrada, P);
      if (r.ganhoCreditoAoCliente <= 0) continue;
      const linhas = tabelaSensibilidade(entrada, P);
      expect(linhas[4].vantagemLiquida).toBeGreaterThanOrEqual(linhas[0].vantagemLiquida);
    }
  });
});
