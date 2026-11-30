import { describe, it, expect } from "vitest";
import { calcularTudo, parametros, type InputsCalculo } from "./calculos";
import { calcularLucroPresumido } from "./calculosLucroPresumido";
import { calcularLucroReal } from "./calculosLucroReal";

/**
 * Cenario de referencia do quadro comparativo: R$ 300.000/mes, Anexo III,
 * servicos em geral, 1 socio com pro-labore de R$ 10.000 e folha de R$ 30.000.
 *
 * Os valores esperados de Simples Nacional e Lucro Presumido foram capturados
 * ANTES da inclusao do bloco do Lucro Real e travam esses dois regimes contra
 * regressoes causadas por mudancas no modulo novo.
 */
const inputsSN: InputsCalculo = {
  anexo: "III",
  dataInicio: "2020-01",
  mesReferencia: "2026-09",
  faturamento12Meses: Array(12).fill(300000),
  faturamentoMes: 300000,
  retencaoPisCofins: false,
  substituicaoIcmsIss: false,
  pagaProLabore: true,
  socios: [10000],
  temFuncionarios: true,
  qtdFuncionarios: 5,
  folhaPagamento: 30000,
  folhaProLabore12: 480000,
  fatorRAuto: true,
};

describe("regressao — Simples Nacional com R$ 300.000/mes no Anexo III", () => {
  const sn = calcularTudo(inputsSN);

  it("mantem aliquota efetiva e DAS", () => {
    expect(sn.aliquotaEfetiva).toBeCloseTo(0.1751, 6);
    expect(sn.dasBruto).toBeCloseTo(52530, 2);
    expect(sn.dasAjustado).toBeCloseTo(52530, 2);
  });

  it("mantem o Fator R e o enquadramento", () => {
    // FS12 agora inclui o FGTS (art. 26, § 1º): (10.000 + 30.000) × 12 = 480.000
    // + 8% × 30.000 × 12 = 28.800 → 508.800 / 3.600.000 = 0,14133, truncado em 0,14
    // (o PGDAS-D trunca o Fator "r" em 2 casas sem arredondar).
    expect(sn.fatorR).toBeCloseTo(0.14, 10);
    expect(sn.fatorRBruto).toBeCloseTo(508_800 / 3_600_000, 10);
    expect(sn.folhaProLabore12Considerada).toBeCloseTo(508_800, 2);
    expect(sn.enquadramentoFatorR).toBe("Anexo V (Fator R < 28%)");
  });

  it("aplica o teto de 5% do ISS redistribuindo o excedente aos federais", () => {
    // ISS efetivo seria 17,51% × 33,5% = 5,86585% → travado em 5%.
    expect(sn.reparticao.iss).toBeCloseTo(300_000 * 0.05, 2);
    // O total do DAS não muda: o excedente vai para os tributos federais.
    expect(sn.reparticao.total).toBeCloseTo(52_530, 2);
  });

  it("mantem encargos e custo total", () => {
    expect(sn.cppPatronalProLabore).toBe(0);
    expect(sn.totalEncargosFunc).toBeCloseTo(2400, 2);
    expect(sn.totalTributosEncargos).toBeCloseTo(54930, 2);
    expect(sn.cargaTributariaEfetiva).toBeCloseTo(0.1831, 6);
  });
});

describe("regressao — Lucro Presumido com R$ 300.000/mes (servicos, ISS 5%)", () => {
  const lp = calcularLucroPresumido({
    faturamentoMes: 300000,
    atividade: "servicosGeral",
    aliquotaICMSPct: 0,
    aliquotaISSPct: 5,
    pagaProLabore: true,
    socios: [10000],
    temFuncionarios: true,
    folhaPagamento: 30000,
    salarioMinimo: parametros.salarioMinimo,
    tetoINSS: parametros.tetoINSS,
  });

  it("mantem as bases de presuncao", () => {
    expect(lp.impostos.basePresuncaoIRPJ).toBeCloseTo(96000, 2);
    expect(lp.impostos.basePresuncaoCSLL).toBeCloseTo(96000, 2);
  });

  it("mantem IRPJ com adicional apos a extracao da funcao compartilhada", () => {
    expect(lp.impostos.irpjSemAdicional).toBeCloseTo(14400, 2);
    expect(lp.impostos.irpjAdicional).toBeCloseTo(7600, 2);
    expect(lp.impostos.irpj).toBeCloseTo(22000, 2);
  });

  it("mantem CSLL, PIS, COFINS, ICMS e ISS", () => {
    expect(lp.impostos.csll).toBeCloseTo(8640, 2);
    expect(lp.impostos.pis).toBeCloseTo(1950, 2);
    expect(lp.impostos.cofins).toBeCloseTo(9000, 2);
    expect(lp.impostos.icms).toBe(0);
    expect(lp.impostos.iss).toBeCloseTo(15000, 2);
    expect(lp.impostos.totalImpostos).toBeCloseTo(56590, 2);
  });

  it("mantem encargos e custo total", () => {
    expect(lp.cppPatronalProLabore).toBeCloseTo(2000, 2);
    expect(lp.totalEncargosFunc).toBeCloseTo(10740, 2);
    expect(lp.totalTributosEncargos).toBeCloseTo(69330, 2);
    expect(lp.cargaTributariaEfetiva).toBeCloseTo(0.2311, 6);
  });
});

describe("Lucro Real no mesmo cenario — reaproveita os encargos do bloco de folha", () => {
  const lp = calcularLucroPresumido({
    faturamentoMes: 300000,
    atividade: "servicosGeral",
    aliquotaICMSPct: 0,
    aliquotaISSPct: 5,
    pagaProLabore: true,
    socios: [10000],
    temFuncionarios: true,
    folhaPagamento: 30000,
    salarioMinimo: parametros.salarioMinimo,
    tetoINSS: parametros.tetoINSS,
  });

  const lr = calcularLucroReal({
    faturamentoMes: 300000,
    despesasDedutiveis: 150000,
    incideICMS: false,
    aliquotaICMSPct: 0,
    incideISS: true,
    aliquotaISSPct: 5,
    cppPatronalProLabore: lp.cppPatronalProLabore,
    prolaboreLiquido: lp.prolaboreLiquido,
    fgts: lp.fgts,
    cppPatronalFolha: lp.cppPatronalFolha,
    ratOutrasEntidades: lp.ratOutrasEntidades,
    totalEncargosFunc: lp.totalEncargosFunc,
  });

  it("apura IRPJ e CSLL sobre o lucro de R$ 150.000", () => {
    expect(lr.impostos.lucroReal).toBeCloseTo(150000, 2);
    expect(lr.impostos.irpjSemAdicional).toBeCloseTo(22500, 2); // 150000 * 15%
    expect(lr.impostos.irpjAdicional).toBeCloseTo(13000, 2); // (150000 - 20000) * 10%
    expect(lr.impostos.csll).toBeCloseTo(13500, 2); // 150000 * 9%
  });

  it("apura PIS/COFINS nao cumulativos com credito sobre as despesas", () => {
    expect(lr.impostos.pis).toBeCloseTo(2475, 2); // (300000 - 150000) * 1,65%
    expect(lr.impostos.cofins).toBeCloseTo(11400, 2); // (300000 - 150000) * 7,6%
  });

  it("usa exatamente os mesmos encargos de folha do Lucro Presumido", () => {
    expect(lr.cppPatronalProLabore).toBe(lp.cppPatronalProLabore);
    expect(lr.totalEncargosFunc).toBe(lp.totalEncargosFunc);
    expect(lr.prolaboreLiquido).toBe(lp.prolaboreLiquido);
  });

  it("fecha o custo total do mes", () => {
    // 35500 IRPJ + 13500 CSLL + 2475 PIS + 11400 COFINS + 15000 ISS = 77875
    expect(lr.impostos.totalImpostos).toBeCloseTo(77875, 2);
    expect(lr.totalTributosEncargos).toBeCloseTo(77875 + 2000 + 10740, 2);
  });
});
