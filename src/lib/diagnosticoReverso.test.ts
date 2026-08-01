import { describe, it, expect } from "vitest";
import { diagnosticarReverso } from "./diagnosticoReverso";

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
    // resultado principal usa a faixa mais baixa (mais comum) e avisa da alternativa
    expect(r.faixaIdentificada?.faixa).toBe(5);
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
