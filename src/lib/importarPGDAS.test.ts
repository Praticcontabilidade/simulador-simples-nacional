import { describe, it, expect } from "vitest";
import { parsePGDAS, parseMoedaBR } from "./importarPGDAS";

// Fixture condensada replicando o texto extraído de um PGDAS-D real
const TEXTO_PGDAS = `
Programa Gerador do Documento de Arrecadação do Simples Nacional - Declaratório
Declaração Original
Período de Apuração: 01/05/2026 a 31/05/2026
1. Identificação do Contribuinte
CNPJ Matriz: 08.202.233/0001-89
Nome empresarial: J A G DA C VANDERLEI
Data de abertura no CNPJ: 07/08/2006
Optante pelo Simples Nacional: Sim
2.Apuração do Simples Nacional
Receita Bruta do PA (RPA) - Competência 279.535,63 0,00 279.535,63
Receita bruta acumulada nos doze meses anteriores 3.208.635,09 0,00 3.208.635,09
2.2.1) Mercado Interno
01/2025 228.118,25 02/2025 210.925,49 03/2025 232.631,82 04/2025 238.075,40
05/2025 352.543,74 06/2025 208.666,34 07/2025 198.035,18 08/2025 225.911,75
09/2025 222.969,31 10/2025 265.619,97 11/2025 316.068,07 12/2025 233.533,94
01/2026 301.184,12 02/2026 281.849,77 03/2026 290.074,85 04/2026 312.178,05
2.2.2) Mercado Externo
01/2025 0,00 02/2025 0,00
Prestação de Serviços, exceto para o exterior - Não sujeitos ao fator "r" e tributados
pelo Anexo III, sem retenção/substituição tributária de ISS, com ISS devido ao próprio
Município do estabelecimento
`;

describe("parseMoedaBR", () => {
  it("converte formato brasileiro para número", () => {
    expect(parseMoedaBR("3.208.635,09")).toBeCloseTo(3208635.09, 2);
    expect(parseMoedaBR("0,00")).toBe(0);
    expect(parseMoedaBR("279.535,63")).toBeCloseTo(279535.63, 2);
  });
});

describe("parsePGDAS", () => {
  const dados = parsePGDAS(TEXTO_PGDAS);

  it("extrai o nome empresarial", () => {
    expect(dados.nomeEmpresa).toBe("J A G DA C VANDERLEI");
  });

  it("extrai o CNPJ", () => {
    expect(dados.cnpj).toBe("08.202.233/0001-89");
  });

  it("extrai a data de abertura como yyyy-MM", () => {
    expect(dados.dataInicio).toBe("2006-08");
  });

  it("extrai o período de apuração como yyyy-MM", () => {
    expect(dados.mesReferencia).toBe("2026-05");
  });

  it("extrai o faturamento do mês (RPA)", () => {
    expect(dados.faturamentoMes).toBeCloseTo(279535.63, 2);
  });

  it("extrai os 12 meses anteriores na ordem correta", () => {
    // índice 0 = 05/2025 (12 meses antes do PA), índice 11 = 04/2026
    expect(dados.faturamento12Meses[0]).toBeCloseTo(352543.74, 2);
    expect(dados.faturamento12Meses[7]).toBeCloseTo(233533.94, 2); // 12/2025
    expect(dados.faturamento12Meses[11]).toBeCloseTo(312178.05, 2); // 04/2026
    expect(dados.faturamento12Meses.every((v) => v !== null)).toBe(true);
  });

  it("soma dos 12 meses bate com o RBT12 declarado", () => {
    const soma = dados.faturamento12Meses.reduce((a: number, b) => a + (b ?? 0), 0);
    expect(soma).toBeCloseTo(3208635.09, 1);
  });

  it("identifica o Anexo III", () => {
    expect(dados.anexo).toBe("III");
  });

  it("identifica que NÃO há retenção/substituição de ISS", () => {
    expect(dados.substituicaoIcmsIss).toBe(false);
  });

  it("detecta retenção quando o texto diz 'com retenção'", () => {
    const comRetencao = TEXTO_PGDAS.replace(
      "sem retenção/substituição tributária",
      "com retenção/substituição tributária"
    );
    expect(parsePGDAS(comRetencao).substituicaoIcmsIss).toBe(true);
  });

  it("retorna avisos para texto vazio sem quebrar", () => {
    const vazio = parsePGDAS("documento qualquer sem dados");
    expect(vazio.nomeEmpresa).toBeNull();
    expect(vazio.avisos.length).toBeGreaterThan(0);
  });
});
