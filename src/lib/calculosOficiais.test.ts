import { describe, it, expect } from "vitest";
import {
  apurarDAS,
  avaliarLimites,
  faixaPorRBT12,
  fatorR,
  LIMITE_SN,
  percentuaisAcimaDoLimite,
  percentuaisEfetivos,
  segregarReceita,
  SUBLIMITE_PADRAO,
  tributosPorFora,
} from "./calculosOficiais";

/**
 * Os números esperados abaixo vêm do Manual do PGDAS-D 2018 (v4) da Receita
 * Federal e da Resolução CGSN nº 140/2018. São o "gabarito" do cálculo.
 */

describe("faixaPorRBT12 — sem vão entre faixas", () => {
  it("não joga valores entre o 'ate' e o 'de' seguinte para a última faixa", () => {
    // 180.000,005 ficava fora de toda faixa no find() antigo e caía na 6ª.
    expect(faixaPorRBT12(180_000.005, "I").faixa).toBe(2);
    expect(faixaPorRBT12(180_000, "I").faixa).toBe(1);
    expect(faixaPorRBT12(3_600_000, "III").faixa).toBe(5);
    expect(faixaPorRBT12(3_600_000.01, "III").faixa).toBe(6);
  });
  it("RBT12 acima do limite usa a última faixa (art. 22, § 5º)", () => {
    expect(faixaPorRBT12(6_000_000, "I").faixa).toBe(6);
  });
});

describe("art. 21, III, 'a' — teto de 5% do ISS com redistribuição", () => {
  it("Anexo III na 5ª faixa: ISS de 5,86585% é travado em 5% e o excedente vai aos federais", () => {
    const r = percentuaisEfetivos(3_600_000, "III");
    // Alíquota efetiva da 5ª faixa: (3.600.000 × 21% − 125.640) / 3.600.000
    expect(r.aliquotaEfetivaFaixa).toBeCloseTo(0.1751, 6);
    expect(r.issAntesTeto).toBeCloseTo(0.0586585, 7);
    expect(r.percentuais.iss).toBeCloseTo(0.05, 10);
    expect(r.issExcedenteRedistribuido).toBeCloseTo(0.0086585, 7);
    // O total não muda: o excedente é redistribuído, não eliminado.
    expect(r.aliquotaTotal).toBeCloseTo(0.1751, 6);
  });

  it("não aplica teto quando o ISS efetivo fica abaixo de 5%", () => {
    const r = percentuaisEfetivos(500_000, "III");
    expect(r.issExcedenteRedistribuido).toBe(0);
    expect(r.percentuais.iss).toBeLessThan(0.05);
  });
});

describe("art. 21, III, 'b' — 6ª faixa com sublimite não excedido", () => {
  it("Anexo III, RBT12 = 4.500.000: ISS da 5ª faixa somado à alíquota da 6ª (Manual, Exemplo 8)", () => {
    const r = percentuaisEfetivos(4_500_000, "III", { baseIcmsIss: 4_500_000 });
    // 6ª faixa: (4.500.000 × 33% − 648.000) / 4.500.000 = 18,60%
    expect(r.aliquotaEfetivaFaixa).toBeCloseTo(0.186, 8);
    // ISS pela 5ª faixa: [(4.500.000 × 21% − 125.640)/4.500.000] × 33,5% = 6,09968%
    expect(r.issAntesTeto).toBeCloseTo(0.0609968, 7);
    expect(r.icmsIssPelaQuintaFaixa).toBe(true);
    // Total = 18,60% + 6,09968% = 24,69968%
    expect(r.aliquotaTotal).toBeCloseTo(0.2469968, 7);
    // Redistribuição usa os federais da 5ª faixa renormalizados:
    // IRPJ = 4%/66,5% = 6,0150%; 1,09968% × 6,0150% = 0,06614%
    expect(r.percentuais.irpj).toBeCloseTo(0.0651 + 0.0109968 * (0.04 / 0.665), 8);
    expect(r.percentuais.cpp).toBeCloseTo(0.0567300 + 0.0109968 * (0.434 / 0.665), 8);
  });

  it("Anexo I, RBT12 = 3.700.000: ICMS da 5ª faixa entra no DAS (sem teto de 5%)", () => {
    const r = percentuaisEfetivos(3_700_000, "I", { baseIcmsIss: 3_700_000 });
    expect(r.aliquotaEfetivaFaixa).toBeCloseTo((3_700_000 * 0.19 - 378_000) / 3_700_000, 8);
    const pct5 = (3_700_000 * 0.143 - 87_300) / 3_700_000;
    expect(r.percentuais.icms).toBeCloseTo(pct5 * 0.335, 8);
    expect(r.percentuais.iss).toBe(0);
  });

  it("com impedimento em vigor, ICMS/ISS não entram no DAS", () => {
    const r = percentuaisEfetivos(4_500_000, "III", { icmsIssForaDoDAS: true });
    expect(r.percentuais.iss).toBe(0);
    expect(r.percentuais.icms).toBe(0);
    expect(r.aliquotaTotal).toBeCloseTo(0.186, 8);
  });
});

describe("art. 24, § 2º e § 4º — segregação da receita do mês", () => {
  it("Manual Exemplo 8: RBA 4.000.000, RPA 1.000.000, sublimite 3,6 mi", () => {
    const s = segregarReceita(1_000_000, 4_000_000, SUBLIMITE_PADRAO);
    expect(s.p1).toBeCloseTo(600_000, 6);
    expect(s.p2).toBeCloseTo(400_000, 6);
    expect(s.p3).toBe(0);
    expect(s.razaoSublimite).toBeCloseTo(0.4, 10);
  });

  it("segrega também a parcela acima de R$ 4,8 mi", () => {
    const s = segregarReceita(1_000_000, 5_000_000, SUBLIMITE_PADRAO);
    expect(s.p1).toBe(0); // todo o mês já está acima do sublimite
    expect(s.p2).toBeCloseTo(800_000, 6);
    expect(s.p3).toBeCloseTo(200_000, 6);
  });
});

describe("apurarDAS — Manual do PGDAS-D, Exemplo 8 (Viva Bem Ltda)", () => {
  const apuracao = apurarDAS({
    anexo: "III",
    rbt12: 4_500_000,
    rpa: 1_000_000,
    rba: 4_000_000,
    sublimite: SUBLIMITE_PADRAO,
  });

  it("segrega em P1 = 600.000 e P2 = 400.000", () => {
    expect(apuracao.parcelas).toHaveLength(2);
    expect(apuracao.parcelas[0].receita).toBeCloseTo(600_000, 6);
    expect(apuracao.parcelas[1].receita).toBeCloseTo(400_000, 6);
  });

  it("alíquota de P1 = 24,69968% e valor devido = R$ 148.198,08", () => {
    expect(apuracao.parcelas[0].aliquota).toBeCloseTo(0.2469968, 7);
    expect(apuracao.parcelas[0].valor).toBeCloseTo(148_198.08, 2);
  });

  it("alíquota de P2 = 24,46585% e valor devido = R$ 97.863,40", () => {
    expect(apuracao.parcelas[1].aliquota).toBeCloseTo(0.2446585, 7);
    expect(apuracao.parcelas[1].valor).toBeCloseTo(97_863.4, 2);
  });

  it("valor devido total = R$ 246.061,48", () => {
    expect(apuracao.total).toBeCloseTo(246_061.48, 2);
  });

  it("ISS de P1 = R$ 30.000,00 e de P2 = R$ 20.000,00 (teto de 5%)", () => {
    expect(apuracao.parcelas[0].receita * apuracao.parcelas[0].percentuais.iss).toBeCloseTo(30_000, 2);
    expect(apuracao.parcelas[1].receita * apuracao.parcelas[1].percentuais.iss).toBeCloseTo(20_000, 2);
    expect(apuracao.porTributo.iss).toBeCloseTo(50_000, 2);
  });

  // O manual arredonda os percentuais de redistribuição em 2 casas (usa 6,02% para o
  // IRPJ, quando 4%/66,5% = 6,0150%), então os centavos por tributo no demonstrativo
  // oficial carregam esse arredondamento. Aqui conferimos com tolerância de R$ 1,00.
  it("IRPJ de P1 ≈ R$ 39.457,20 (alíquota 6,5762% com a sobra do ISS)", () => {
    expect(apuracao.parcelas[0].percentuais.irpj).toBeCloseTo(0.065762, 5);
    expect(apuracao.parcelas[0].receita * apuracao.parcelas[0].percentuais.irpj).toBeCloseTo(39_457.2, 0);
  });

  it("CPP de P1 ≈ R$ 38.343,91 (alíquota 6,39065%)", () => {
    expect(apuracao.parcelas[0].percentuais.cpp).toBeCloseTo(0.0639065, 5);
    expect(apuracao.parcelas[0].receita * apuracao.parcelas[0].percentuais.cpp).toBeCloseTo(38_343.91, 0);
  });

  it("o cálculo ingênuo (só a 6ª faixa) subestima o DAS em mais de R$ 60 mil", () => {
    const ingenuo = 1_000_000 * 0.186; // alíquota efetiva da 6ª faixa, ISS = 0 na tabela
    expect(apuracao.total - ingenuo).toBeGreaterThan(60_000);
  });
});

describe("percentuaisAcimaDoLimite — art. 24, II", () => {
  it("Anexo III: federais travados em 4,8 mi na 6ª faixa", () => {
    const r = percentuaisAcimaDoLimite("III", SUBLIMITE_PADRAO);
    const esperado = (LIMITE_SN * 0.33 - 648_000) / LIMITE_SN; // 19,5%
    expect(r.aliquotaEfetivaFaixa).toBeCloseTo(esperado, 8);
    // ICMS/ISS seguem a regra da alínea "b" do inciso I (travados no sublimite)
    expect(r.issAntesTeto).toBeCloseTo(0.0586585, 7);
    expect(r.percentuais.iss).toBeCloseTo(0.05, 10);
  });
});

describe("avaliarLimites — art. 12 e situações 1 a 8 das Perguntas e Respostas", () => {
  function serie(valores: Record<string, number>) {
    return Object.entries(valores).map(([competencia, valor]) => ({ competencia, valor }));
  }

  it("RBA dentro do sublimite: nenhum efeito", () => {
    const s = avaliarLimites(serie({ "2026-01": 100_000, "2026-02": 100_000 }), "2026-02");
    expect(s.excedeuSublimite).toBe(false);
    expect(s.efeitoImpedimento).toBe("nenhum");
    expect(s.icmsIssForaDoDAS).toBe(false);
  });

  it("situação 5: excesso de até 20% do sublimite → impedimento no ano seguinte", () => {
    const s = avaliarLimites(serie({ "2026-01": 3_500_000, "2026-02": 300_000 }), "2026-02");
    expect(s.rba).toBe(3_800_000);
    expect(s.excessoSublimitePct).toBeCloseTo(200_000 / 3_600_000, 8);
    expect(s.efeitoImpedimento).toBe("ano_seguinte");
    expect(s.icmsIssForaDoDAS).toBe(false); // ainda recolhe ICMS/ISS no DAS este ano
    expect(s.competenciaImpedimento).toBe("2027-01");
  });

  it("situação 6: excesso acima de 20% → impedimento a partir do mês seguinte", () => {
    const s = avaliarLimites(
      serie({ "2026-01": 4_000_000, "2026-02": 400_000, "2026-03": 100_000 }),
      "2026-03"
    );
    expect(s.efeitoImpedimento).toBe("mes_seguinte");
    expect(s.competenciaImpedimento).toBe("2026-03");
    expect(s.icmsIssForaDoDAS).toBe(true); // o PA 2026-03 já está no impedimento
  });

  it("no mês do próprio excesso acima de 20%, o ICMS/ISS ainda está no DAS", () => {
    const s = avaliarLimites(serie({ "2026-01": 4_400_000 }), "2026-01");
    expect(s.efeitoImpedimento).toBe("mes_seguinte");
    expect(s.competenciaImpedimento).toBe("2026-02");
    expect(s.icmsIssForaDoDAS).toBe(false);
  });

  it("situação 2: RBAA acima do sublimite → ICMS/ISS fora do DAS desde janeiro", () => {
    const s = avaliarLimites(serie({ "2026-01": 200_000 }), "2026-01", SUBLIMITE_PADRAO, 4_000_000);
    expect(s.efeitoImpedimento).toBe("desde_janeiro");
    expect(s.icmsIssForaDoDAS).toBe(true);
  });

  it("situação 7: RBA acima de 4,8 mi em até 20% → exclusão no ano seguinte", () => {
    const s = avaliarLimites(serie({ "2026-01": 5_000_000 }), "2026-01");
    expect(s.efeitoExclusao).toBe("ano_seguinte");
  });

  it("situação 8: RBA acima de 4,8 mi em mais de 20% → exclusão no mês seguinte", () => {
    const s = avaliarLimites(serie({ "2026-01": 6_000_000 }), "2026-01");
    expect(s.efeitoExclusao).toBe("mes_seguinte");
  });

  it("usa a RBA, não a RBT12, como parâmetro", () => {
    // RBT12 alta (12 meses a cavalo de dois anos) mas RBA do ano baixa.
    const s = avaliarLimites(
      serie({
        "2025-07": 500_000,
        "2025-08": 500_000,
        "2025-09": 500_000,
        "2025-10": 500_000,
        "2025-11": 500_000,
        "2025-12": 500_000,
        "2026-01": 300_000,
      }),
      "2026-01"
    );
    expect(s.rba).toBe(300_000);
    expect(s.excedeuSublimite).toBe(false);
  });
});

describe("RBT12 do art. 22 (início de atividade x empresa estabelecida)", () => {
  // Importado aqui para não poluir o topo: estas funções vivem em ./calculos.
  it("13º mês em diante: soma dos 12 meses anteriores (§ 1º)", async () => {
    const { calcularRBT12Oficial } = await import("./calculos");
    expect(calcularRBT12Oficial(Array(12).fill(100_000), 50_000, 999)).toBe(1_200_000);
    expect(calcularRBT12Oficial(Array(12).fill(100_000), 50_000, 13)).toBe(1_200_000);
  });
  it("1º mês de atividade: receita do próprio mês × 12 (§ 2º)", async () => {
    const { calcularRBT12Oficial } = await import("./calculos");
    expect(calcularRBT12Oficial(Array(12).fill(0), 50_000, 1)).toBe(600_000);
  });
  it("do 2º ao 12º mês: média dos meses ANTERIORES × 12 (§ 3º)", async () => {
    const { calcularRBT12Oficial } = await import("./calculos");
    // 6º mês de atividade: 5 meses anteriores de R$ 30.000 → média 30.000 × 12
    const serie = [...Array(7).fill(0), ...Array(5).fill(30_000)];
    expect(calcularRBT12Oficial(serie, 40_000, 6)).toBe(360_000);
  });
  it("empresa estabelecida sem data de início não cai na regra de início", async () => {
    const { calcularMesesAtividadeReal, calcularRBT12Oficial } = await import("./calculos");
    expect(calcularMesesAtividadeReal("", "2026-05")).toBe(999);
    expect(calcularRBT12Oficial(Array(12).fill(100_000), 10_000, 999)).toBe(1_200_000);
  });
  it("aberta em 2006 e apurando em 2026 soma os 12 meses, não a média", async () => {
    const { calcularMesesAtividadeReal, calcularRBT12Oficial } = await import("./calculos");
    const meses = calcularMesesAtividadeReal("2006-08", "2026-05");
    expect(meses).toBeGreaterThan(13);
    expect(calcularRBT12Oficial(Array(12).fill(100_000), 10_000, meses)).toBe(1_200_000);
  });
});

describe("fatorR — truncamento em 2 casas (Manual, item 8.2.1)", () => {
  it("0,2774 é considerado 0,27 → Anexo V", () => {
    expect(fatorR(277_400, 1_000_000)).toBe(0.27);
  });
  it("0,2799 ainda é 0,27 → Anexo V (o simulador dizia Anexo III)", () => {
    expect(fatorR(279_900, 1_000_000)).toBe(0.27);
  });
  it("0,28 exato → Anexo III", () => {
    expect(fatorR(280_000, 1_000_000)).toBe(0.28);
  });
  it("FS12 = 0 e RBT12 > 0 → 0,01", () => {
    expect(fatorR(0, 1_000_000)).toBe(0.01);
  });
  it("FS12 > 0 e RBT12 = 0 → 0,28", () => {
    expect(fatorR(10_000, 0)).toBe(0.28);
  });
});

describe("tributosPorFora", () => {
  it("zero quando o ICMS/ISS continuam no DAS", () => {
    const s = avaliarLimites([{ competencia: "2026-01", valor: 100_000 }], "2026-01");
    expect(tributosPorFora(100_000, s, 0.05, 0).total).toBe(0);
  });
  it("cobra ISS municipal quando o impedimento está em vigor", () => {
    const s = avaliarLimites(
      [{ competencia: "2026-01", valor: 100_000 }],
      "2026-01",
      SUBLIMITE_PADRAO,
      4_000_000
    );
    const r = tributosPorFora(100_000, s, 0.05, 0);
    expect(r.iss).toBeCloseTo(5_000, 2);
    expect(r.total).toBeCloseTo(5_000, 2);
    expect(r.motivo).toContain("ano anterior");
  });
});
