import { describe, it, expect } from "vitest";
import { calcularIRRFMensal, calcularReducaoMensal, parametrosIRRF } from "./irrf";
import { calcularProLaboreSocios, calcularTudo, type InputsCalculo } from "./calculos";
import { calcularProLaboreSociosLP } from "./calculosLucroPresumido";

/** INSS de 11% do socio com teto, igual ao usado pelo simulador. */
const inss = (valor: number) => Math.min(valor, 8475.55) * 0.11;

describe("parametros", () => {
  it("declaram a vigencia da tabela", () => {
    expect(parametrosIRRF.vigencia).toBe("2026-01");
    expect(parametrosIRRF.tabelaMensal).toHaveLength(5);
  });
});

describe("reducao mensal da Lei 15.270/2025", () => {
  it("vale o maximo ate R$ 5.000", () => {
    expect(calcularReducaoMensal(3000)).toBeCloseTo(312.89, 2);
    expect(calcularReducaoMensal(5000)).toBeCloseTo(312.89, 2);
  });

  it("decresce linearmente entre R$ 5.000,01 e R$ 7.350", () => {
    // 978,62 - 0,133145 x 6000 = 179,75
    expect(calcularReducaoMensal(6000)).toBeCloseTo(179.75, 2);
  });

  it("praticamente zera no limite e some acima dele", () => {
    expect(calcularReducaoMensal(7350)).toBeCloseTo(0, 1);
    expect(calcularReducaoMensal(7350.01)).toBe(0);
    expect(calcularReducaoMensal(10000)).toBe(0);
  });
});

describe("calcularIRRFMensal", () => {
  it("rendimento zero nao gera imposto", () => {
    expect(calcularIRRFMensal(0, 0).irrf).toBe(0);
  });

  it("ate R$ 5.000 o imposto fica zerado pela reducao", () => {
    for (const valor of [1621, 2500, 4000, 5000]) {
      expect(calcularIRRFMensal(valor, inss(valor)).irrf).toBe(0);
    }
  });

  it("R$ 5.000: usa o desconto simplificado e a reducao cobre o imposto inteiro", () => {
    // INSS 550 < 607,20 -> simplificado; base 4.392,80 -> 22,5% - 675,49 = 312,89
    const r = calcularIRRFMensal(5000, 550);
    expect(r.deducaoAplicada).toBe("simplificado");
    expect(r.baseCalculo).toBeCloseTo(4392.8, 2);
    expect(r.impostoTabela).toBeCloseTo(312.89, 2);
    expect(r.irrf).toBe(0);
  });

  it("R$ 6.000: faixa de reducao parcial", () => {
    // INSS 660 > 607,20 -> legal; base 5.340 -> 27,5% - 908,73 = 559,77
    // reducao 179,75 -> IRRF 380,02
    const r = calcularIRRFMensal(6000, 660);
    expect(r.deducaoAplicada).toBe("legal");
    expect(r.baseCalculo).toBeCloseTo(5340, 2);
    expect(r.impostoTabela).toBeCloseTo(559.77, 2);
    expect(r.reducao).toBeCloseTo(179.75, 2);
    expect(r.irrf).toBeCloseTo(380.02, 2);
  });

  it("R$ 10.000: sem reducao, INSS no teto", () => {
    // INSS 932,31; base 9.067,69 -> 27,5% - 908,73 = 1.584,88
    const r = calcularIRRFMensal(10000, inss(10000));
    expect(r.baseCalculo).toBeCloseTo(9067.69, 2);
    expect(r.reducao).toBe(0);
    expect(r.irrf).toBeCloseTo(1584.88, 2);
  });

  it("dependentes entram na deducao legal", () => {
    const sem = calcularIRRFMensal(10000, inss(10000), 0);
    const com = calcularIRRFMensal(10000, inss(10000), 2);
    // 2 x 189,59 x 27,5% = 104,27
    expect(sem.irrf - com.irrf).toBeCloseTo(104.27, 2);
  });

  it("o imposto nunca e negativo", () => {
    for (const valor of [100, 2428.8, 5000, 7349.99]) {
      expect(calcularIRRFMensal(valor, 0).irrf).toBeGreaterThanOrEqual(0);
    }
  });

  it("nao ha salto: o imposto cresce continuamente em torno de R$ 5.000 e R$ 7.350", () => {
    const a = calcularIRRFMensal(5000, inss(5000)).irrf;
    const b = calcularIRRFMensal(5010, inss(5010)).irrf;
    expect(b - a).toBeLessThan(10);
    const c = calcularIRRFMensal(7340, inss(7340)).irrf;
    const d = calcularIRRFMensal(7360, inss(7360)).irrf;
    expect(d - c).toBeLessThan(15);
  });
});

describe("IRRF no pro-labore dos regimes", () => {
  it("Simples: o liquido desconta INSS e IRRF de cada socio", () => {
    const r = calcularProLaboreSocios([10000, 4000], true, "III");
    expect(r.irrfPorSocio[0]).toBeCloseTo(1584.88, 2);
    expect(r.irrfPorSocio[1]).toBe(0);
    expect(r.irrfTotal).toBeCloseTo(1584.88, 2);
    expect(r.liquidoPorSocio[0]).toBeCloseTo(10000 - 932.31 - 1584.88, 2);
    expect(r.liquidoTotal).toBeCloseTo(r.liquidoPorSocio[0] + r.liquidoPorSocio[1], 6);
  });

  it("Presumido: mesmo IRRF do Simples para o mesmo pro-labore", () => {
    const sn = calcularProLaboreSocios([10000, 6000], true, "III");
    const lp = calcularProLaboreSociosLP([10000, 6000], true, 1621, 8475.55);
    expect(lp.irrfDoSocio).toBeCloseTo(sn.irrfTotal, 6);
    expect(lp.prolaboreLiquido).toBeCloseTo(sn.liquidoTotal, 6);
  });

  it("IRRF e retencao: nao muda o custo da empresa", () => {
    const base: InputsCalculo = {
      anexo: "III",
      dataInicio: "2020-01",
      mesReferencia: "2026-09",
      faturamento12Meses: Array(12).fill(300000),
      faturamentoMes: 300000,
      retencaoPisCofins: false,
      substituicaoIcmsIss: false,
      pagaProLabore: true,
      socios: [10000],
      temFuncionarios: false,
      qtdFuncionarios: 0,
      folhaPagamento: 0,
      folhaProLabore12: 0,
      fatorRAuto: true,
    };
    const r = calcularTudo(base);
    expect(r.irrfDoSocio).toBeCloseTo(1584.88, 2);
    // o total de tributos e encargos da empresa segue sendo so o DAS
    expect(r.totalTributosEncargos).toBeCloseTo(r.dasAjustado + r.cppPatronalProLabore + r.totalEncargosFunc, 6);
  });
});
