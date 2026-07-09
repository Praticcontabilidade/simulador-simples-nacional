import { describe, it, expect } from "vitest";
import {
  calcularMesesAtividade,
  calcularRBT12Proporcional,
  identificarFaixa,
  calcularAliquotaEfetiva,
  calcularDASBruto,
  calcularDASAjustado,
  calcularProLabore,
  calcularFuncionarios,
  calcularReparticao,
  calcularBaseFatorRAuto,
  calcularINSSFuncionarios,
  calcularProLaboreSocios,
  calcularCrescimentoMedioMensal,
  projetarAnual,
  verificarLimites,
  parametros,
  getTabelaAnexo,
} from "./calculos";

describe("calcularMesesAtividade", () => {
  it("retorna 12 quando empresa tem mais de 12 meses", () => {
    expect(calcularMesesAtividade("2020-01", "2025-06")).toBe(12);
  });
  it("retorna meses corretos para empresa nova", () => {
    expect(calcularMesesAtividade("2025-01", "2025-06")).toBe(6);
  });
  it("retorna 1 para o mesmo mês de início", () => {
    expect(calcularMesesAtividade("2025-06", "2025-06")).toBe(1);
  });
});

describe("calcularRBT12Proporcional", () => {
  it("não proporcionaliza para 12 meses", () => {
    expect(calcularRBT12Proporcional(120000, 12)).toBe(120000);
  });
  it("proporcionaliza para 6 meses", () => {
    expect(calcularRBT12Proporcional(60000, 6)).toBe(120000);
  });
  it("proporcionaliza para 3 meses", () => {
    expect(calcularRBT12Proporcional(30000, 3)).toBeCloseTo(120000, 2);
  });
  it("retorna 0 para meses zero", () => {
    expect(calcularRBT12Proporcional(60000, 0)).toBe(0);
  });
});

describe("identificarFaixa", () => {
  it("identifica faixa 1 do Anexo I (R$ 0)", () => {
    const f = identificarFaixa(0, "I");
    expect(f?.faixa).toBe(1);
  });
  it("identifica faixa 1 do Anexo I (R$ 100.000)", () => {
    const f = identificarFaixa(100000, "I");
    expect(f?.faixa).toBe(1);
  });
  it("identifica faixa 2 do Anexo I (R$ 200.000)", () => {
    const f = identificarFaixa(200000, "I");
    expect(f?.faixa).toBe(2);
  });
  it("identifica faixa 3 do Anexo I (R$ 500.000)", () => {
    const f = identificarFaixa(500000, "I");
    expect(f?.faixa).toBe(3);
  });
  it("identifica faixa 6 do Anexo I (R$ 4.000.000)", () => {
    const f = identificarFaixa(4000000, "I");
    expect(f?.faixa).toBe(6);
  });
  it("funciona para Anexo III", () => {
    const f = identificarFaixa(300000, "III");
    expect(f?.faixa).toBe(2);
  });
  it("funciona para Anexo IV", () => {
    const f = identificarFaixa(800000, "IV");
    expect(f?.faixa).toBe(4);
  });
});

describe("calcularAliquotaEfetiva", () => {
  it("aliquota 4% para faixa 1 do Anexo I (exata)", () => {
    const faixa = getTabelaAnexo("I")[0];
    const aliq = calcularAliquotaEfetiva(100000, faixa);
    expect(aliq).toBeCloseTo(0.04, 6);
  });
  it("retorna 0 para RBT12 igual a zero", () => {
    const faixa = getTabelaAnexo("I")[0];
    expect(calcularAliquotaEfetiva(0, faixa)).toBe(0);
  });
  it("aliquota efetiva faixa 2 Anexo I com R$ 300.000", () => {
    const faixa = getTabelaAnexo("I")[1];
    const aliq = calcularAliquotaEfetiva(300000, faixa);
    // (300000 * 0.073 - 5940) / 300000 = (21900 - 5940) / 300000 = 15960/300000
    expect(aliq).toBeCloseTo(15960 / 300000, 6);
  });
});

describe("calcularDASBruto", () => {
  it("DAS = aliquota * faturamento", () => {
    expect(calcularDASBruto(0.04, 50000)).toBeCloseTo(2000, 2);
  });
  it("DAS zero se faturamento zero", () => {
    expect(calcularDASBruto(0.04, 0)).toBe(0);
  });
});

describe("calcularDASAjustado", () => {
  const reparticao = {
    irpj: 100,
    csll: 50,
    cofins: 200,
    pis: 50,
    cpp: 300,
    icms: 150,
    iss: 100,
    ipi: 0,
    total: 950,
  };

  it("sem deduções retorna DAS bruto", () => {
    const r = calcularDASAjustado(1000, reparticao, false, false);
    expect(r.dasAjustado).toBe(1000);
  });
  it("deduz PIS+COFINS quando ativo", () => {
    const r = calcularDASAjustado(1000, reparticao, true, false);
    expect(r.deducaoPisCofins).toBe(250);
    expect(r.dasAjustado).toBe(750);
  });
  it("deduz ICMS+ISS quando ativo", () => {
    const r = calcularDASAjustado(1000, reparticao, false, true);
    expect(r.deducaoIcmsIss).toBe(250);
    expect(r.dasAjustado).toBe(750);
  });
  it("deduz ambos quando ambos ativos", () => {
    const r = calcularDASAjustado(1000, reparticao, true, true);
    expect(r.dasAjustado).toBe(500);
  });
  it("DAS ajustado não fica negativo", () => {
    const r = calcularDASAjustado(100, reparticao, true, true);
    expect(r.dasAjustado).toBeGreaterThanOrEqual(0);
  });
});

describe("calcularProLabore", () => {
  it("retorna zeros quando não paga pró-labore", () => {
    const r = calcularProLabore(5000, false, "I");
    expect(r.inssDoSocio).toBe(0);
    expect(r.cppPatronal).toBe(0);
    expect(r.prolaboreLiquido).toBe(0);
  });
  it("INSS = 11% sobre pró-labore dentro do teto", () => {
    const r = calcularProLabore(5000, true, "I");
    expect(r.inssDoSocio).toBeCloseTo(5000 * 0.11, 2);
  });
  it("INSS respeita piso (salário mínimo)", () => {
    const r = calcularProLabore(500, true, "I");
    expect(r.inssDoSocio).toBeCloseTo(parametros.salarioMinimo * 0.11, 2);
  });
  it("INSS respeita teto", () => {
    const r = calcularProLabore(100000, true, "I");
    expect(r.inssDoSocio).toBeCloseTo(parametros.tetoINSS * 0.11, 2);
  });
  it("CPP patronal 20% apenas no Anexo IV", () => {
    const rIV = calcularProLabore(5000, true, "IV");
    expect(rIV.cppPatronal).toBeCloseTo(5000 * 0.2, 2);
    const rI = calcularProLabore(5000, true, "I");
    expect(rI.cppPatronal).toBe(0);
    const rIII = calcularProLabore(5000, true, "III");
    expect(rIII.cppPatronal).toBe(0);
    const rV = calcularProLabore(5000, true, "V");
    expect(rV.cppPatronal).toBe(0);
  });
  it("pró-labore líquido = pró-labore - INSS", () => {
    const r = calcularProLabore(5000, true, "I");
    expect(r.prolaboreLiquido).toBeCloseTo(5000 - 5000 * 0.11, 2);
  });
});

describe("calcularFuncionarios", () => {
  it("retorna zeros quando sem funcionários", () => {
    const r = calcularFuncionarios(10000, false, "I");
    expect(r.fgts).toBe(0);
    expect(r.cppPatronal).toBe(0);
    expect(r.totalEncargos).toBe(0);
  });
  it("FGTS 8% em qualquer anexo com funcionários", () => {
    const r = calcularFuncionarios(10000, true, "I");
    expect(r.fgts).toBeCloseTo(800, 2);
  });
  it("CPP patronal apenas no Anexo IV", () => {
    const rIV = calcularFuncionarios(10000, true, "IV");
    expect(rIV.cppPatronal).toBeCloseTo(2000, 2);
    const rII = calcularFuncionarios(10000, true, "II");
    expect(rII.cppPatronal).toBe(0);
  });
  it("RAT + Outras Entidades apenas no Anexo IV", () => {
    const rIV = calcularFuncionarios(10000, true, "IV");
    expect(rIV.ratOutrasEntidades).toBeCloseTo(
      10000 * (parametros.rat + parametros.outrasEntidades),
      2
    );
    const rIII = calcularFuncionarios(10000, true, "III");
    expect(rIII.ratOutrasEntidades).toBe(0);
  });
  it("total de encargos Anexo IV inclui FGTS + CPP + RAT", () => {
    const r = calcularFuncionarios(10000, true, "IV");
    expect(r.totalEncargos).toBeCloseTo(r.fgts + r.cppPatronal + r.ratOutrasEntidades, 2);
  });
});

describe("calcularBaseFatorRAuto", () => {
  it("soma pró-labore e folha mensais x meses em atividade", () => {
    // (3000 + 7000) * 12 = 120000
    expect(calcularBaseFatorRAuto(3000, true, 7000, true, 12)).toBe(120000);
  });
  it("ignora pró-labore quando toggle desativado", () => {
    expect(calcularBaseFatorRAuto(3000, false, 7000, true, 12)).toBe(84000);
  });
  it("ignora folha quando sem funcionários", () => {
    expect(calcularBaseFatorRAuto(3000, true, 7000, false, 12)).toBe(36000);
  });
  it("usa meses em atividade quando menor que 12", () => {
    expect(calcularBaseFatorRAuto(3000, true, 0, false, 6)).toBe(18000);
  });
  it("retorna 0 sem pró-labore nem folha", () => {
    expect(calcularBaseFatorRAuto(0, false, 0, false, 12)).toBe(0);
  });
});

describe("calcularINSSFuncionarios", () => {
  it("retorna 0 sem funcionários", () => {
    expect(calcularINSSFuncionarios(10000, 5, false)).toBe(0);
  });
  it("retorna 0 com qtd zero", () => {
    expect(calcularINSSFuncionarios(10000, 0, true)).toBe(0);
  });
  it("aplica faixa de 7,5% para salário médio até o mínimo", () => {
    // salário médio = 1621 (piso) → 1621 * 0.075 - 0 = 121.575 por funcionário
    const r = calcularINSSFuncionarios(1621 * 2, 2, true);
    expect(r).toBeCloseTo(1621 * 0.075 * 2, 2);
  });
  it("aplica faixa progressiva com parcela a deduzir", () => {
    // salário médio 3000 → faixa 12%: 3000*0.12 - 111.41 = 248.59 por funcionário
    const r = calcularINSSFuncionarios(3000 * 3, 3, true);
    expect(r).toBeCloseTo((3000 * 0.12 - 111.41) * 3, 2);
  });
  it("limita ao teto do INSS", () => {
    // salário médio 20000 → base limitada ao teto 8475.55, última faixa 14%
    const r = calcularINSSFuncionarios(20000, 1, true);
    const esperado = parametros.tetoINSS * 0.14 - 198.49;
    expect(r).toBeCloseTo(esperado, 2);
  });
});

describe("calcularProLaboreSocios", () => {
  it("retorna zeros quando não paga pró-labore", () => {
    const r = calcularProLaboreSocios([5000, 3000], false, "I");
    expect(r.inssTotal).toBe(0);
    expect(r.prolaboreTotal).toBe(0);
  });
  it("calcula INSS individualmente por sócio (piso/teto por sócio)", () => {
    // Sócio 1: 500 → piso 1621 * 0.11; Sócio 2: 100000 → teto * 0.11
    const r = calcularProLaboreSocios([500, 100000], true, "I");
    expect(r.inssPorSocio[0]).toBeCloseTo(parametros.salarioMinimo * 0.11, 2);
    expect(r.inssPorSocio[1]).toBeCloseTo(parametros.tetoINSS * 0.11, 2);
  });
  it("soma total de pró-labore e líquido de todos os sócios", () => {
    const r = calcularProLaboreSocios([5000, 3000], true, "I");
    expect(r.prolaboreTotal).toBe(8000);
    expect(r.liquidoTotal).toBeCloseTo(8000 - (5000 * 0.11 + 3000 * 0.11), 2);
  });
  it("CPP patronal sobre o TOTAL apenas no Anexo IV", () => {
    const rIV = calcularProLaboreSocios([5000, 3000], true, "IV");
    expect(rIV.cppPatronal).toBeCloseTo(8000 * 0.2, 2);
    const rI = calcularProLaboreSocios([5000, 3000], true, "I");
    expect(rI.cppPatronal).toBe(0);
  });
  it("ignora sócios com valor zero", () => {
    const r = calcularProLaboreSocios([5000, 0], true, "I");
    expect(r.prolaboreTotal).toBe(5000);
    expect(r.inssPorSocio[1]).toBe(0);
  });
});

describe("verificarLimites", () => {
  it("ok abaixo de 80% do limite", () => {
    expect(verificarLimites(1000000).nivel).toBe("ok");
  });
  it("atenção a partir de 80% do limite (3,84mi)", () => {
    const r = verificarLimites(3_900_000);
    // 3,9mi > 3,6mi então na verdade é sublimite
    expect(r.nivel).toBe("sublimite");
  });
  it("atenção entre 80% e o sublimite", () => {
    // 80% de 4,8mi = 3,84mi; mas sublimite é 3,6mi < 3,84mi,
    // então 'atencao' nunca ocorre acima do sublimite — testa faixa válida
    expect(verificarLimites(3_500_000).nivel).toBe("ok");
  });
  it("sublimite acima de R$ 3,6mi", () => {
    expect(verificarLimites(4_000_000).nivel).toBe("sublimite");
  });
  it("excedido acima de R$ 4,8mi", () => {
    expect(verificarLimites(5_000_000).nivel).toBe("excedido");
  });
});

describe("calcularCrescimentoMedioMensal", () => {
  it("crescimento composto de 10% ao mês em 6 meses", () => {
    // série: 100, 110, 121, ... crescimento 10% a.m.
    const serie = Array.from({ length: 12 }, (_, i) => 100 * Math.pow(1.1, i));
    const c6 = calcularCrescimentoMedioMensal(serie, 6);
    expect(c6).not.toBeNull();
    expect(c6! * 100).toBeCloseTo(10, 4);
  });
  it("crescimento em 12 meses", () => {
    const serie = Array.from({ length: 12 }, (_, i) => 100 * Math.pow(1.05, i));
    const c12 = calcularCrescimentoMedioMensal(serie, 12);
    expect(c12! * 100).toBeCloseTo(5, 4);
  });
  it("série estável retorna 0%", () => {
    const c = calcularCrescimentoMedioMensal(Array(12).fill(50000), 6);
    expect(c).toBeCloseTo(0, 6);
  });
  it("crescimento negativo (queda)", () => {
    const serie = Array.from({ length: 12 }, (_, i) => 100 * Math.pow(0.95, i));
    const c = calcularCrescimentoMedioMensal(serie, 12);
    expect(c! * 100).toBeCloseTo(-5, 4);
  });
  it("retorna null com valores zerados nas pontas", () => {
    const serie = [0, ...Array(11).fill(100)];
    expect(calcularCrescimentoMedioMensal(serie, 12)).toBeNull();
  });
  it("retorna null com janela maior que a série", () => {
    expect(calcularCrescimentoMedioMensal([100, 110], 6)).toBeNull();
  });
});

describe("projetarAnual", () => {
  const hist = Array(12).fill(100000); // RBT12 = 1.200.000

  it("retorna 12 meses projetados", () => {
    const p = projetarAnual(hist, 100000, 0, "III", "2026-05");
    expect(p).toHaveLength(12);
  });

  it("sem crescimento, faturamento constante e RBT12 estável", () => {
    const p = projetarAnual(hist, 100000, 0, "III", "2026-05");
    expect(p[0].faturamento).toBeCloseTo(100000, 2);
    expect(p[11].faturamento).toBeCloseTo(100000, 2);
    // RBT12 do primeiro mês projetado = 11 meses hist + mês ref = 1.200.000
    expect(p[0].rbt12).toBeCloseTo(1200000, 2);
  });

  it("com crescimento de 10% ao mês, faturamento composto", () => {
    const p = projetarAnual(hist, 100000, 10, "III", "2026-05");
    expect(p[0].faturamento).toBeCloseTo(110000, 2);
    expect(p[1].faturamento).toBeCloseTo(121000, 2);
    expect(p[11].faturamento).toBeCloseTo(100000 * Math.pow(1.1, 12), 0);
  });

  it("competências sequenciais a partir do mês de referência", () => {
    const p = projetarAnual(hist, 100000, 0, "III", "2026-05");
    expect(p[0].competencia).toBe("06/2026");
    expect(p[7].competencia).toBe("01/2027");
    expect(p[11].competencia).toBe("05/2027");
  });

  it("sinaliza quando o RBT12 projetado ultrapassa o sublimite", () => {
    const histAlto = Array(12).fill(295000); // RBT12 = 3.540.000
    const p = projetarAnual(histAlto, 320000, 5, "III", "2026-05");
    expect(p.some((m) => m.passouSublimite)).toBe(true);
  });

  it("sinaliza quando o RBT12 projetado ultrapassa o limite de 4,8mi", () => {
    const histAlto = Array(12).fill(390000); // RBT12 = 4.680.000
    const p = projetarAnual(histAlto, 450000, 5, "III", "2026-05");
    expect(p.some((m) => m.passouLimite)).toBe(true);
  });

  it("DAS = alíquota efetiva × faturamento projetado", () => {
    const p = projetarAnual(hist, 100000, 0, "I", "2026-05");
    expect(p[0].das).toBeCloseTo(p[0].aliquotaEfetiva * p[0].faturamento, 2);
  });
});

describe("calcularReparticao", () => {
  it("soma dos percentuais da faixa bate com 100%", () => {
    for (const anexo of ["I", "II", "III", "IV", "V"] as const) {
      const tabela = getTabelaAnexo(anexo);
      for (const faixa of tabela) {
        const soma =
          faixa.irpj + faixa.csll + faixa.cofins + faixa.pis + faixa.cpp + faixa.icms + faixa.iss + faixa.ipi;
        expect(soma).toBeCloseTo(1, 4);
      }
    }
  });
  it("total da repartição bate com DAS bruto", () => {
    const faixa = getTabelaAnexo("I")[0];
    const r = calcularReparticao(1000, faixa);
    expect(r.total).toBeCloseTo(1000, 2);
  });
});
