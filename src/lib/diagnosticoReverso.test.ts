import { describe, it, expect } from "vitest";
import { diagnosticarReverso } from "./diagnosticoReverso";

// Bug fix (reportado): Modo B com faturamento baixo (ex: R$ 3.300) às vezes
// afirmava falsamente que o RBT12 excedia R$ 4,8 milhões, ou dizia "não foi
// possível identificar a faixa" mesmo com valores coerentes. Causa raiz:
// (1) o casamento por inversão de fórmula era instável perto do denominador
// zero e (2) o fallback de "excede o teto" testava apenas a faixa 6, o que
// disparava falso-positivo para anexos com alíquotas nominais altas nas
// faixas intermediárias (III, IV, V) mesmo com faturamento baixo. Corrigido
// usando intervalos de alíquota efetiva por faixa com tolerância a
// arredondamento. Os testes abaixo cobrem exatamente esse cenário.
describe("diagnosticarReverso — regressão do bug de faturamento baixo (Modo B)", () => {
  it("Anexo I, faturamento R$ 3.300/mês, guia exata da faixa 1", () => {
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: 132, faturamentoMes: 3300,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
    expect(r.mensagemErro).toBeUndefined();
  });

  it("Anexo III (Fator R), faturamento R$ 3.300/mês, guia exata da faixa 1", () => {
    // Anexo III faixa 1: aliq=0.06, PD=0 -> DAS = 3300*0.06 = 198
    const r = diagnosticarReverso({
      anexo: "III", situacao: "estabelecida", modo: "B", dasValor: 198, faturamentoMes: 3300,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
  });

  it("Anexo V, faturamento R$ 3.300/mês — alíquota nominal da faixa 1 já é alta (15,5%) e NÃO deve disparar falso teto de R$ 4,8mi", () => {
    // Anexo V faixa 1: aliq=0.155 -> DAS = 3300*0.155 = 511.5
    const r = diagnosticarReverso({
      anexo: "V", situacao: "estabelecida", modo: "B", dasValor: 511.5, faturamentoMes: 3300,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
    expect(r.mensagemErro).toBeUndefined();
  });

  it("Anexo IV, faturamento baixo, guia com pequeno desvio de arredondamento (guia real) — deve identificar a faixa mesmo sem bater exatamente", () => {
    // Faixa 1 exata seria DAS=148.50; simula uma guia real com R$3 de diferença
    // (ex: pequenas diferenças de composição da guia) — deve ainda achar faixa 1 por aproximação.
    const r = diagnosticarReverso({
      anexo: "IV", situacao: "estabelecida", modo: "B", dasValor: 151.50, faturamentoMes: 3300,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
  });

  it("faturamento alto (R$ 300.000/mês) continua funcionando nas faixas superiores", () => {
    // RBT12=3.000.000 (faixa 5, Anexo I): aliq=0.143, PD=87300
    const rbt12 = 3000000;
    const aliqEfetiva = (rbt12 * 0.143 - 87300) / rbt12;
    const das = 300000 * aliqEfetiva;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 300000,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(5);
    expect(r.rbt12Estimado).toBeCloseTo(3000000, -1);
  });

  it("guia deliberadamente incompatível com o faturamento retorna erro, mesmo com faturamento baixo", () => {
    // faturamentoMes=3300 mas DAS de 30% (muito acima de qualquer faixa plausível para esse porte)
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: 3300 * 0.30, faturamentoMes: 3300,
    });
    expect(r.sucesso).toBe(false);
    expect(r.mensagemErro).toBeTruthy();
  });

  it("mensagem de 'não identificado' só aparece em cenários realmente inconsistentes, não em cenários válidos de faturamento baixo", () => {
    for (const [anexo, das] of [
      ["I", 132] as const,
      ["II", 148.5] as const,
      ["III", 198] as const,
      ["IV", 148.5] as const,
      ["V", 511.5] as const,
    ]) {
      const r = diagnosticarReverso({
        anexo, situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 3300,
      });
      expect(r.sucesso, `Anexo ${anexo} deveria ter sucesso`).toBe(true);
      expect(r.mensagemErro).toBeUndefined();
    }
  });
});

describe("diagnosticarReverso — validações", () => {
  it("erro quando o valor da guia não é informado", () => {
    const r = diagnosticarReverso({ anexo: "I", situacao: "estabelecida", modo: "A", dasValor: 0 });
    expect(r.sucesso).toBe(false);
    expect(r.mensagemErro).toMatch(/guia/i);
  });

  it("erro quando Modo B sem faturamento do mês", () => {
    const r = diagnosticarReverso({ anexo: "I", situacao: "estabelecida", modo: "B", dasValor: 1000 });
    expect(r.sucesso).toBe(false);
    expect(r.mensagemErro).toMatch(/faturamento/i);
  });

  it("erro quando DAS maior que o faturamento do mês", () => {
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: 5000, faturamentoMes: 4000,
    });
    expect(r.sucesso).toBe(false);
    expect(r.mensagemErro).toMatch(/maior/i);
  });

  it("erro amigável quando o RBT12 implícito ultrapassa o teto do Simples (Modo A)", () => {
    const r = diagnosticarReverso({ anexo: "I", situacao: "estabelecida", modo: "A", dasValor: 5000000 });
    expect(r.sucesso).toBe(false);
    expect(r.mensagemErro).toMatch(/4,8 milhões/);
  });
});

describe("diagnosticarReverso — Modo B (estabelecida), Anexo I", () => {
  it("identifica a faixa 2 com round-trip exato", () => {
    // RBT12=300000, faturamentoMes=25000 -> aliqEfetiva = (300000*0.073-5940)/300000 = 0.0532
    const das = 25000 * 0.0532;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 25000,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(2);
    expect(r.rbt12Estimado).toBeCloseTo(300000, 0);
    expect(r.aliquotaEfetiva).toBeCloseTo(0.0532, 6);
  });

  it("faixa 1 é indeterminada em RBT12 (alíquota efetiva == nominal p/ qualquer RBT12 na faixa)", () => {
    const das = 50000 * 0.04; // aliqNominal faixa 1 do Anexo I = 4%
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 50000,
    });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
    expect(r.rbt12IndeterminadoNaFaixa1).toBe(true);
    expect(r.rbt12Estimado).toBeNull();
    expect(r.aliquotaEfetiva).toBeCloseTo(0.04, 6);
  });

  it("calcula distância até a próxima faixa", () => {
    const das = 25000 * 0.0532;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 25000,
    });
    expect(r.distanciaProximaFaixa).toBeCloseTo(360000 - 300000, 0);
  });

  it("sinaliza ambiguidade quando a guia é compatível com a faixa 5 E a faixa 6 (sublimite ICMS/ISS)", () => {
    // RBT12=4000000 na faixa 6: aliq=0.19, PD=378000. A partir da faixa 6 o
    // ICMS/ISS sai do DAS, o que faz a aliqEfetiva "cair" e coincidir com um
    // ponto válido da faixa 5 — ambiguidade real do modelo, não um bug.
    const rbt12 = 4000000;
    const aliqEfetiva = (rbt12 * 0.19 - 378000) / rbt12;
    const faturamentoMes = 100000;
    const das = faturamentoMes * aliqEfetiva;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes,
    });
    expect(r.sucesso).toBe(true);
    // resultado principal usa a faixa mais baixa entre as compatíveis e avisa da alternativa
    expect(r.faixaIdentificada?.faixa).toBeLessThan(6);
    expect(r.avisoAmbiguidade).toBeTruthy();
  });

  it("não sinaliza ambiguidade em cenário claro de faixa intermediária", () => {
    const das = 25000 * 0.0532;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 25000,
    });
    expect(r.avisoAmbiguidade).toBeUndefined();
  });
});

describe("diagnosticarReverso — Modo A (só a guia), Anexo I", () => {
  it("identifica a faixa 2 assumindo faturamento estável", () => {
    // faturamentoMes=30000, rbt12=360000 (limite superior da faixa 2)
    const rbt12 = 360000;
    const aliqEfetiva = (rbt12 * 0.073 - 5940) / rbt12;
    const faturamentoMes = 30000;
    const das = faturamentoMes * aliqEfetiva;
    const r = diagnosticarReverso({ anexo: "I", situacao: "estabelecida", modo: "A", dasValor: das });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(2);
    expect(r.rbt12Estimado).toBeCloseTo(360000, 0);
    expect(r.faturamentoMesEstimado).toBeCloseTo(30000, 0);
    expect(r.premissa).toBe("estavel");
  });

  it("funciona corretamente na faixa 1 (sem indeterminação, diferente do Modo B)", () => {
    // faturamentoMes=10000, rbt12=120000 (dentro da faixa 1: 0 a 180000)
    const das = 10000 * 0.04;
    const r = diagnosticarReverso({ anexo: "I", situacao: "estabelecida", modo: "A", dasValor: das });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
    expect(r.rbt12Estimado).toBeCloseTo(120000, 0); // 12 * 10000
    expect(r.faturamentoMesEstimado).toBeCloseTo(10000, 0);
  });

  it("marca premissa proporcionalizada quando situação é empresa nova", () => {
    const das = 10000 * 0.04;
    const r = diagnosticarReverso({ anexo: "I", situacao: "nova", modo: "A", dasValor: das });
    expect(r.sucesso).toBe(true);
    expect(r.premissa).toBe("proporcionalizada");
  });
});

describe("diagnosticarReverso — Empresa nova + Modo B (converge para RBT12 = 12x)", () => {
  it("calcula RBT12 = 12 * faturamentoMes diretamente", () => {
    const r = diagnosticarReverso({
      anexo: "I", situacao: "nova", modo: "B", dasValor: 2000, faturamentoMes: 50000,
    });
    expect(r.sucesso).toBe(true);
    expect(r.rbt12Estimado).toBeCloseTo(600000, 0);
    expect(r.faixaIdentificada?.faixa).toBe(3);
    expect(r.faturamentoMesEstimado).toBe(50000);
    expect(r.premissa).toBe("proporcionalizada");
  });

  it("aliquota efetiva calculada pela tabela oficial para o RBT12 encontrado", () => {
    const r = diagnosticarReverso({
      anexo: "I", situacao: "nova", modo: "B", dasValor: 2000, faturamentoMes: 50000,
    });
    // RBT12=600000, faixa3: aliq=0.095, PD=13860 => (600000*0.095-13860)/600000
    const esperado = (600000 * 0.095 - 13860) / 600000;
    expect(r.aliquotaEfetiva).toBeCloseTo(esperado, 6);
  });
});

describe("diagnosticarReverso — outros anexos", () => {
  it("funciona para o Anexo III", () => {
    // Anexo III faixa1: aliq=0.06, PD=0. faturamentoMes=10000 -> rbt12=120000 (dentro de 0-180000)
    const das = 10000 * 0.06;
    const r = diagnosticarReverso({ anexo: "III", situacao: "estabelecida", modo: "A", dasValor: das });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
  });

  it("funciona para o Anexo V", () => {
    // Anexo V faixa1: aliq=0.155, PD=0. faturamentoMes=10000 -> rbt12=120000 (dentro de 0-180000)
    const das = 10000 * 0.155;
    const r = diagnosticarReverso({ anexo: "V", situacao: "estabelecida", modo: "A", dasValor: das });
    expect(r.sucesso).toBe(true);
    expect(r.faixaIdentificada?.faixa).toBe(1);
  });
});

describe("diagnosticarReverso — alertaLimite reaproveitado de calculos.ts", () => {
  it("preenche alertaLimite quando o RBT12 é conhecido", () => {
    const das = 25000 * 0.0532;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 25000,
    });
    expect(r.alertaLimite).not.toBeNull();
    expect(r.alertaLimite?.nivel).toBe("ok");
  });

  it("alertaLimite nulo quando RBT12 indeterminado (faixa 1 no Modo B)", () => {
    const das = 50000 * 0.04;
    const r = diagnosticarReverso({
      anexo: "I", situacao: "estabelecida", modo: "B", dasValor: das, faturamentoMes: 50000,
    });
    expect(r.alertaLimite).toBeNull();
  });
});
