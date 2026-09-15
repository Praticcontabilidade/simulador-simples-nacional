import { describe, it, expect } from "vitest";
import {
  projetarTransicao,
  ANO_INICIAL,
  ANO_FINAL,
  type CenarioProjecao,
} from "./projecaoTransicao";
import {
  calcularReformaHibrido,
  parametrosReformaPadrao,
  type EntradaReforma,
  type ParametrosReforma,
} from "./calculosReformaHibrido";

/** Cenario de referencia: R$ 300.000/mes, Anexo III, RBT12 de R$ 3,6 mi. */
const entrada: EntradaReforma = {
  anexo: "III",
  rbt12: 3_600_000,
  faturamentoMes: 300_000,
  comprasInsumosMes: 60_000,
  percentualB2B: 0.5,
  redutorSetorial: 0,
};

function projetar(cenario: CenarioProjecao, parametros: ParametrosReforma = parametrosReformaPadrao) {
  const resultado = calcularReformaHibrido(entrada, parametros);
  return {
    resultado,
    projecao: projetarTransicao({
      resultado,
      parametros,
      cenario,
      faturamentoMes: entrada.faturamentoMes,
    }),
  };
}

describe("estrutura da projecao", () => {
  it("cobre os oito anos de 2026 a 2033", () => {
    const { projecao } = projetar("unificado");
    expect(projecao.linhas).toHaveLength(8);
    expect(projecao.linhas[0].ano).toBe(ANO_INICIAL);
    expect(projecao.linhas[7].ano).toBe(ANO_FINAL);
    expect(projecao.linhas.map((l) => l.ano)).toEqual([
      2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033,
    ]);
  });

  it("o total de cada ano e a soma das tres colunas", () => {
    const { projecao } = projetar("unificado");
    for (const linha of projecao.linhas) {
      expect(linha.total).toBeCloseTo(linha.sistemaAntigo + linha.ibs + linha.cbs, 6);
    }
  });
});

describe("2026 reproduz o resultado mensal do modulo x 12", () => {
  it("Cenario A: bate com o DAS bruto do mes x 12", () => {
    const { resultado, projecao } = projetar("unificado");
    const linha2026 = projecao.linhas[0];
    expect(linha2026.total).toBeCloseTo(resultado.dasBruto * 12, 6);
    expect(linha2026.total).toBeCloseTo(resultado.cargaUnificada * 12, 6);
    // Em 2026 nada foi migrado ainda.
    expect(linha2026.ibs).toBe(0);
    expect(linha2026.cbs).toBe(0);
    expect(linha2026.sistemaAntigo).toBeCloseTo(resultado.dasBruto * 12, 6);
    expect(linha2026.variacaoVs2026).toBe(0);
  });

  it("Cenario B: bate com a carga hibrida do mes x 12", () => {
    const { resultado, projecao } = projetar("hibrido");
    expect(projecao.linhas[0].total).toBeCloseTo(resultado.cargaHibrida * 12, 6);
  });
});

describe("curva de transicao", () => {
  it("2027 e 2028 substituem PIS/COFINS pela CBS, sem IBS", () => {
    const { projecao } = projetar("unificado");
    const [, a2027, a2028] = projecao.linhas;
    expect(a2027.ibs).toBe(0);
    expect(a2028.ibs).toBe(0);
    expect(a2027.cbs).toBeGreaterThan(0);
    // A CBS entra integralmente de uma vez e nao muda entre 2027 e 2028.
    expect(a2028.cbs).toBeCloseTo(a2027.cbs, 6);
  });

  it("o sistema antigo so comeca a recuar em 2029", () => {
    const { projecao } = projetar("unificado");
    const [a2026, a2027, a2028, a2029] = projecao.linhas;
    expect(a2027.sistemaAntigo).toBeLessThan(a2026.sistemaAntigo); // saiu PIS/COFINS
    expect(a2028.sistemaAntigo).toBeCloseTo(a2027.sistemaAntigo, 6);
    expect(a2029.sistemaAntigo).toBeLessThan(a2028.sistemaAntigo);
  });

  it("a parcela migravel do sistema antigo cai 10% ao ano de forma acumulativa", () => {
    const { projecao } = projetar("unificado");
    const linhas = projecao.linhas;
    // Parcela que ainda nao migrou em cada ano, isolando o que nunca migra.
    const naoMigravel = linhas[7].sistemaAntigo;
    const restante = (ano: number) =>
      linhas.find((l) => l.ano === ano)!.sistemaAntigo - naoMigravel;
    const base2028 = restante(2028);
    expect(restante(2029)).toBeCloseTo(base2028 * 0.9, 6);
    expect(restante(2030)).toBeCloseTo(base2028 * 0.81, 6);
    expect(restante(2031)).toBeCloseTo(base2028 * 0.729, 6);
    expect(restante(2032)).toBeCloseTo(base2028 * 0.6561, 6);
    expect(restante(2033)).toBeCloseTo(0, 6);
  });

  it("o IBS avanca ate o valor pleno em 2033", () => {
    const { resultado, projecao } = projetar("unificado");
    const a2033 = projecao.linhas[7];
    const ivaPleno = entrada.faturamentoMes * 12 * resultado.aliquotaSaida;
    expect(a2033.ibs + a2033.cbs).toBeCloseTo(ivaPleno, 6);
  });

  it("IRPJ/CSLL/CPP continuam devidos depois de 2033", () => {
    const { projecao } = projetar("unificado");
    // A coluna do sistema antigo nao zera: sobra o que a reforma nao alcanca.
    expect(projecao.linhas[7].sistemaAntigo).toBeGreaterThan(0);
  });
});

describe("parametros sao a unica fonte de verdade", () => {
  it("a divisao IBS/CBS acompanha as aliquotas de referencia", () => {
    const { projecao } = projetar("unificado");
    const total = parametrosReformaPadrao.aliquotaIBS + parametrosReformaPadrao.aliquotaCBS;
    expect(projecao.participacaoIBS).toBeCloseTo(parametrosReformaPadrao.aliquotaIBS / total, 10);
    expect(projecao.participacaoCBS).toBeCloseTo(parametrosReformaPadrao.aliquotaCBS / total, 10);
    expect(projecao.participacaoIBS + projecao.participacaoCBS).toBeCloseTo(1, 10);
  });

  it("aumentar a aliquota de referencia do IBS aumenta o total de 2033", () => {
    const base = projetar("unificado").projecao;
    const maisIBS: ParametrosReforma = { ...parametrosReformaPadrao, aliquotaIBS: 0.25 };
    const alterada = projetar("unificado", maisIBS).projecao;
    expect(alterada.linhas[7].total).toBeGreaterThan(base.linhas[7].total);
    // 2026 nao muda: ainda e o sistema antigo integral.
    expect(alterada.linhas[0].total).toBeCloseTo(base.linhas[0].total, 6);
  });

  it("o redutor setorial reduz o IVA pleno de 2033", () => {
    const resultado = calcularReformaHibrido({ ...entrada, redutorSetorial: 0.6 }, parametrosReformaPadrao);
    const comRedutor = projetarTransicao({
      resultado,
      parametros: parametrosReformaPadrao,
      cenario: "unificado",
      faturamentoMes: entrada.faturamentoMes,
    });
    const semRedutor = projetar("unificado").projecao;
    expect(comRedutor.linhas[7].total).toBeLessThan(semRedutor.linhas[7].total);
  });
});

describe("variacao percentual", () => {
  it("e sempre medida contra o total de 2026", () => {
    const { projecao } = projetar("unificado");
    for (const linha of projecao.linhas) {
      expect(linha.variacaoVs2026).toBeCloseTo(linha.total / projecao.totalBase2026 - 1, 8);
    }
  });

  it("faturamento zero nao divide por zero", () => {
    const resultado = calcularReformaHibrido(
      { ...entrada, faturamentoMes: 0, rbt12: 0 },
      parametrosReformaPadrao
    );
    const projecao = projetarTransicao({
      resultado,
      parametros: parametrosReformaPadrao,
      cenario: "unificado",
      faturamentoMes: 0,
    });
    expect(projecao.linhas.every((l) => l.total === 0)).toBe(true);
    expect(projecao.linhas.every((l) => l.variacaoVs2026 === 0)).toBe(true);
  });
});
