import { describe, it, expect } from "vitest";
import {
  calcularImpostosLP,
  calcularProLaboreLP,
  calcularFuncionariosLP,
  calcularLucroPresumido,
  atividadeIncideICMS,
  atividadeIncideISS,
  parametrosLP,
} from "./calculosLucroPresumido";

describe("atividadeIncideICMS / atividadeIncideISS", () => {
  it("comercioIndustria incide ICMS, nao ISS", () => {
    expect(atividadeIncideICMS("comercioIndustria")).toBe(true);
    expect(atividadeIncideISS("comercioIndustria")).toBe(false);
  });
  it("servicosGeral incide ISS, nao ICMS", () => {
    expect(atividadeIncideICMS("servicosGeral")).toBe(false);
    expect(atividadeIncideISS("servicosGeral")).toBe(true);
  });
  it("revendaCombustiveis incide ICMS", () => {
    expect(atividadeIncideICMS("revendaCombustiveis")).toBe(true);
  });
  it("transporteCargas incide ICMS", () => {
    expect(atividadeIncideICMS("transporteCargas")).toBe(true);
  });
  it("transportePassageiros incide ISS", () => {
    expect(atividadeIncideISS("transportePassageiros")).toBe(true);
  });
  it("servicosHospitalares incide ISS", () => {
    expect(atividadeIncideISS("servicosHospitalares")).toBe(true);
  });
});

describe("calcularImpostosLP", () => {
  it("IRPJ sem adicional - comercio faturamento R$ 100.000", () => {
    // base = 100000 * 0.08 = 8000; IRPJ = 8000 * 0.15 = 1200; adicional = 0 (8000 < 20000)
    const r = calcularImpostosLP(100000, "comercioIndustria", 0, 0);
    expect(r.basePresuncaoIRPJ).toBeCloseTo(8000, 2);
    expect(r.irpjSemAdicional).toBeCloseTo(1200, 2);
    expect(r.irpjAdicional).toBe(0);
    expect(r.irpj).toBeCloseTo(1200, 2);
  });

  it("IRPJ COM adicional de 10% - servicos faturamento R$ 200.000", () => {
    // base = 200000 * 0.32 = 64000
    // IRPJ normal = 64000 * 0.15 = 9600
    // adicional = (64000 - 20000) * 0.10 = 44000 * 0.10 = 4400
    const r = calcularImpostosLP(200000, "servicosGeral", 0, 0);
    expect(r.basePresuncaoIRPJ).toBeCloseTo(64000, 2);
    expect(r.irpjSemAdicional).toBeCloseTo(9600, 2);
    expect(r.irpjAdicional).toBeCloseTo(4400, 2);
    expect(r.irpj).toBeCloseTo(14000, 2);
  });

  it("adicional de IRPJ nao incide quando base <= 20000", () => {
    const r = calcularImpostosLP(50000, "servicosGeral", 0, 0);
    // base = 50000 * 0.32 = 16000 < 20000
    expect(r.irpjAdicional).toBe(0);
  });

  it("CSLL - servicos gerais faturamento R$ 100.000", () => {
    // base = 100000 * 0.32 = 32000; CSLL = 32000 * 0.09 = 2880
    const r = calcularImpostosLP(100000, "servicosGeral", 0, 0);
    expect(r.basePresuncaoCSLL).toBeCloseTo(32000, 2);
    expect(r.csll).toBeCloseTo(2880, 2);
  });

  it("CSLL - comercio faturamento R$ 100.000", () => {
    // base = 100000 * 0.12 = 12000; CSLL = 12000 * 0.09 = 1080
    const r = calcularImpostosLP(100000, "comercioIndustria", 0, 0);
    expect(r.basePresuncaoCSLL).toBeCloseTo(12000, 2);
    expect(r.csll).toBeCloseTo(1080, 2);
  });

  it("PIS cumulativo 0,65%", () => {
    const r = calcularImpostosLP(100000, "servicosGeral", 0, 0);
    expect(r.pis).toBeCloseTo(100000 * parametrosLP.pisCumulativo, 2);
  });

  it("COFINS cumulativo 3%", () => {
    const r = calcularImpostosLP(100000, "servicosGeral", 0, 0);
    expect(r.cofins).toBeCloseTo(100000 * parametrosLP.cofinsCumulativo, 2);
  });

  it("ICMS incide apenas em atividades de comercio/industria", () => {
    const rCom = calcularImpostosLP(100000, "comercioIndustria", 12, 0);
    expect(rCom.icms).toBeCloseTo(12000, 2);
    const rSvc = calcularImpostosLP(100000, "servicosGeral", 12, 0);
    expect(rSvc.icms).toBe(0);
  });

  it("ISS incide apenas em atividades de servicos", () => {
    const rSvc = calcularImpostosLP(100000, "servicosGeral", 0, 5);
    expect(rSvc.iss).toBeCloseTo(5000, 2);
    const rCom = calcularImpostosLP(100000, "comercioIndustria", 0, 5);
    expect(rCom.iss).toBe(0);
  });

  it("ICMS e ISS zerados quando aliquota 0", () => {
    const r = calcularImpostosLP(100000, "comercioIndustria", 0, 0);
    expect(r.icms).toBe(0);
    expect(r.iss).toBe(0);
  });

  it("total de impostos bate com a soma dos componentes", () => {
    const r = calcularImpostosLP(100000, "servicosGeral", 0, 3);
    expect(r.totalImpostos).toBeCloseTo(r.irpj + r.csll + r.pis + r.cofins + r.icms + r.iss, 2);
  });
});

describe("calcularProLaboreLP", () => {
  it("retorna zeros quando nao paga pro-labore", () => {
    const r = calcularProLaboreLP(5000, false, 1621, 8475.55);
    expect(r.inssDoSocio).toBe(0);
    expect(r.cppPatronal).toBe(0);
  });

  it("CPP patronal SEMPRE incide no Lucro Presumido (20%)", () => {
    const r = calcularProLaboreLP(5000, true, 1621, 8475.55);
    expect(r.cppPatronal).toBeCloseTo(5000 * 0.2, 2);
  });

  it("INSS respeita piso (salario minimo)", () => {
    const r = calcularProLaboreLP(500, true, 1621, 8475.55);
    expect(r.inssDoSocio).toBeCloseTo(1621 * 0.11, 2);
  });

  it("INSS respeita teto", () => {
    const r = calcularProLaboreLP(100000, true, 1621, 8475.55);
    expect(r.inssDoSocio).toBeCloseTo(8475.55 * 0.11, 2);
  });

  it("pro-labore liquido = pro-labore - INSS", () => {
    const r = calcularProLaboreLP(5000, true, 1621, 8475.55);
    expect(r.prolaboreLiquido).toBeCloseTo(5000 - 5000 * 0.11, 2);
  });
});

describe("calcularFuncionariosLP", () => {
  it("retorna zeros sem funcionarios", () => {
    const r = calcularFuncionariosLP(10000, false);
    expect(r.totalEncargos).toBe(0);
  });

  it("FGTS 8%", () => {
    const r = calcularFuncionariosLP(10000, true);
    expect(r.fgts).toBeCloseTo(800, 2);
  });

  it("CPP patronal SEMPRE incide (20%)", () => {
    const r = calcularFuncionariosLP(10000, true);
    expect(r.cppPatronal).toBeCloseTo(2000, 2);
  });

  it("RAT + Outras Entidades SEMPRE incidem", () => {
    const r = calcularFuncionariosLP(10000, true);
    const esperado = 10000 * (parametrosLP.encargosFolhaEProlabore.rat + parametrosLP.encargosFolhaEProlabore.outrasEntidades);
    expect(r.ratOutrasEntidades).toBeCloseTo(esperado, 2);
  });

  it("total = FGTS + CPP + RAT/Outras", () => {
    const r = calcularFuncionariosLP(10000, true);
    expect(r.totalEncargos).toBeCloseTo(r.fgts + r.cppPatronal + r.ratOutrasEntidades, 2);
  });
});

describe("calcularLucroPresumido (integração)", () => {
  it("carga tributaria efetiva calculada corretamente", () => {
    const r = calcularLucroPresumido({
      faturamentoMes: 50000,
      atividade: "servicosGeral",
      aliquotaICMSPct: 0,
      aliquotaISSPct: 3,
      pagaProLabore: true,
      prolabore: 3000,
      temFuncionarios: false,
      folhaPagamento: 0,
      salarioMinimo: 1621,
      tetoINSS: 8475.55,
    });
    expect(r.cargaTributariaEfetiva).toBeCloseTo(r.totalTributosEncargos / 50000, 6);
  });

  it("total = impostos + CPP prolabore + encargos funcionarios", () => {
    const r = calcularLucroPresumido({
      faturamentoMes: 80000,
      atividade: "comercioIndustria",
      aliquotaICMSPct: 12,
      aliquotaISSPct: 0,
      pagaProLabore: true,
      prolabore: 4000,
      temFuncionarios: true,
      folhaPagamento: 8000,
      salarioMinimo: 1621,
      tetoINSS: 8475.55,
    });
    expect(r.totalTributosEncargos).toBeCloseTo(
      r.impostos.totalImpostos + r.cppPatronalProLabore + r.totalEncargosFunc,
      2
    );
  });

  it("carga zero quando faturamento zero", () => {
    const r = calcularLucroPresumido({
      faturamentoMes: 0,
      atividade: "servicosGeral",
      aliquotaICMSPct: 0,
      aliquotaISSPct: 0,
      pagaProLabore: false,
      prolabore: 0,
      temFuncionarios: false,
      folhaPagamento: 0,
      salarioMinimo: 1621,
      tetoINSS: 8475.55,
    });
    expect(r.cargaTributariaEfetiva).toBe(0);
  });
});
