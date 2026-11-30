import { describe, it, expect } from "vitest";
import {
  compararComOficial,
  entradasDoPacote,
  ErroPacote,
  validarPacote,
  type PacoteOficial,
  type PacoteSimulador,
} from "./integraContador";
import { zeroPorTributo, type PorTributo } from "./calculosOficiais";

function porTributo(v: Partial<PorTributo>): PorTributo {
  return { ...zeroPorTributo(), ...v };
}

function pacoteValido(): PacoteSimulador {
  return {
    versao: 1,
    entradas: {
      nomeEmpresa: "EMPRESA EXEMPLO LTDA",
      cnpj: "11111111000111",
      anexo: "III",
      dataInicio: "2006-08",
      mesReferencia: "2026-10",
      faturamento12Meses: Array(12).fill(300_000),
      faturamentoMes: 100_000,
      retencaoPisCofins: false,
      substituicaoIcmsIss: false,
      pagaProLabore: false,
      socios: [0],
      temFuncionarios: false,
      qtdFuncionarios: 0,
      folhaPagamento: 0,
      folhaProLabore12: 0,
      fatorRAuto: true,
      crescimentoPctMensal: 0,
      sublimite: 3_600_000,
      rbaa: 2_900_000,
    },
    oficial: null,
    fiscal: {
      regimeApuracao: null,
      temMensagensNovasCaixaPostal: null,
      situacaoFiscal: null,
      pendencias: [],
      parcelamentos: [],
      dasDoPeriodo: null,
      declaracoesDoAno: [],
    },
    origem: {
      ambiente: "producao",
      geradoEm: "2026-10-31T10:00:00",
      servicosChamados: [],
      chamadasCobradas: 5,
      avisos: [],
    },
  };
}

describe("validarPacote", () => {
  it("aceita um pacote bem formado", () => {
    expect(validarPacote(pacoteValido()).versao).toBe(1);
  });
  it("recusa versão maior do que a suportada", () => {
    const p = { ...pacoteValido(), versao: 99 };
    expect(() => validarPacote(p)).toThrow(ErroPacote);
    expect(() => validarPacote(p)).toThrow(/versão 99/);
  });
  it("recusa série que não tem 12 meses", () => {
    const p = pacoteValido();
    p.entradas.faturamento12Meses = Array(11).fill(300_000);
    expect(() => validarPacote(p)).toThrow(/12 valores numéricos/);
  });
  it("recusa anexo inválido", () => {
    const p = pacoteValido();
    (p.entradas as { anexo: string }).anexo = "VI";
    expect(() => validarPacote(p)).toThrow(/Anexo inválido/);
  });
  it("recusa mesReferencia fora do formato AAAA-MM", () => {
    const p = pacoteValido();
    p.entradas.mesReferencia = "10/2026";
    expect(() => validarPacote(p)).toThrow(/AAAA-MM/);
  });
  it("recusa qualquer coisa que não seja objeto", () => {
    expect(() => validarPacote("{}")).toThrow(ErroPacote);
    expect(() => validarPacote(null)).toThrow(ErroPacote);
  });
});

describe("entradasDoPacote", () => {
  it("leva RBAA e sublimite declarados para a simulação", () => {
    const c = entradasDoPacote(pacoteValido());
    expect(c.rbaa).toBe(2_900_000);
    expect(c.sublimite).toBe(3_600_000);
  });
  it("desliga o Fator R automático quando a FS12 veio da declaração", () => {
    const p = pacoteValido();
    p.entradas.folhaProLabore12 = 500_000;
    const c = entradasDoPacote(p);
    expect(c.folhaProLabore12).toBe(500_000);
    expect(c.fatorRAuto).toBe(false);
  });
  it("não sobrescreve a folha quando a declaração não informou", () => {
    expect(entradasDoPacote(pacoteValido()).folhaProLabore12).toBeUndefined();
  });
});

describe("compararComOficial — tolerância", () => {
  const oficial = (over: Partial<PacoteOficial> = {}): PacoteOficial => ({
    fonte: "declaracao_pdf",
    numeroDeclaracao: null,
    dataHoraTransmissao: null,
    rbt12: null,
    rba: null,
    fs12: null,
    fatorR: null,
    porTributo: { irpj: 20_000.0, iss: 5_000.0 },
    total: 25_000.0,
    atividades: [],
    anexos: ["III"],
    mensagens: [],
    ...over,
  });

  it("aceita diferenças de centavos vindas do arredondamento do PGDAS-D", () => {
    // O manual arredonda os percentuais de redistribuição do ISS em 2 casas,
    // o que produz diferença proporcional ao valor de cada tributo.
    const c = compararComOficial(
      porTributo({ irpj: 19_999.85, iss: 5_000.0 }),
      25_000.0,
      oficial()
    );
    expect(c.divergencias).toBe(0);
    expect(c.veredito).toMatch(/Confere/);
    expect(c.veredito).toMatch(/arredondamento/);
  });

  it("acusa divergência real num tributo (acima de 0,01% do valor)", () => {
    const c = compararComOficial(
      porTributo({ irpj: 20_060.0, iss: 5_000.0 }),
      25_000.0,
      oficial()
    );
    expect(c.divergencias).toBe(1);
    expect(c.linhas.find((l) => l.tributo === "irpj")?.divergente).toBe(true);
  });

  it("o total não tem folga: diferença de 1 centavo já é divergência", () => {
    const c = compararComOficial(
      porTributo({ irpj: 20_000.0, iss: 5_000.0 }),
      25_000.04,
      oficial()
    );
    expect(c.veredito).toMatch(/Divergência/);
  });

  it("diz quando não há valores oficiais para comparar", () => {
    const c = compararComOficial(porTributo({ irpj: 1 }), 1, null);
    expect(c.linhas).toHaveLength(0);
    expect(c.veredito).toMatch(/conferir/);
  });
});

describe("compararComOficial — conferência de premissas", () => {
  const base: PacoteOficial = {
    fonte: "declaracao_pdf",
    numeroDeclaracao: null,
    dataHoraTransmissao: null,
    rbt12: null,
    rba: 3_200_000.0,
    fs12: null,
    fatorR: null,
    sublimite: 3_600_000,
    impedidoIcmsIss: false,
    porTributo: { iss: 5_000.0 },
    total: 5_000.0,
    atividades: [],
    anexos: ["III"],
    mensagens: [],
  };
  const situacao = {
    icmsIssForaDoDAS: false,
    sublimite: 3_600_000,
    rba: 3_200_000.0,
  };

  it("não alerta quando a premissa bate com a declaração", () => {
    const c = compararComOficial(porTributo({ iss: 5_000.0 }), 5_000.0, base, [], situacao);
    expect(c.alertas.filter((a) => /impedida|Sublimite|RBA/.test(a))).toHaveLength(0);
  });

  it("alerta quando a declaração diz que o ICMS/ISS já saiu do DAS", () => {
    const c = compararComOficial(
      porTributo({ iss: 5_000.0 }),
      5_000.0,
      { ...base, impedidoIcmsIss: true },
      [],
      situacao
    );
    expect(c.alertas.some((a) => /ESTÁ impedida/.test(a))).toBe(true);
  });

  it("alerta quando o simulador acha que saiu e a declaração diz que não", () => {
    const c = compararComOficial(porTributo({}), 0, base, [], {
      ...situacao,
      icmsIssForaDoDAS: true,
    });
    expect(c.alertas.some((a) => /NÃO está impedida/.test(a))).toBe(true);
  });

  it("alerta sublimite divergente", () => {
    const c = compararComOficial(porTributo({ iss: 5_000.0 }), 5_000.0, base, [], {
      ...situacao,
      sublimite: 1_800_000,
    });
    expect(c.alertas.some((a) => /Sublimite divergente/.test(a))).toBe(true);
  });

  it("alerta RBA divergente (série de 12 meses não cobre o ano todo)", () => {
    const c = compararComOficial(porTributo({ iss: 5_000.0 }), 5_000.0, base, [], {
      ...situacao,
      rba: 1_000_000,
    });
    expect(c.alertas.some((a) => /RBA divergente/.test(a))).toBe(true);
  });

  it("avisa que o PDF é fonte indicativa", () => {
    const c = compararComOficial(porTributo({ iss: 5_000.0 }), 5_000.0, base, [], situacao);
    expect(c.alertas.some((a) => /TRANSDECLARACAO11/.test(a))).toBe(true);
  });

  it("avisa quando a declaração tem mais de um anexo", () => {
    const c = compararComOficial(
      porTributo({ iss: 5_000.0 }),
      5_000.0,
      { ...base, anexos: ["I", "III"] },
      [],
      situacao
    );
    expect(c.alertas.some((a) => /mais de um anexo/.test(a))).toBe(true);
  });
});
