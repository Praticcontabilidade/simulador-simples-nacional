import { describe, it, expect } from "vitest";
import { parseFolha } from "./importarFolha";

// Fixture condensada replicando o texto extraído do Extrato Mensal (Domínio)
const TEXTO_FOLHA = `
13 - J A G DA C VANDERLEI 0001 Página: 1/4
Empresa: CNPJ: 08.202.233/0001-89 Emissão: 02/06/2026
Cálculo: Folha Mensal Competência: 05/2026
EXTRATO MENSAL
Empr.: 26 BRUNO CARNEIRO BOEIRA Situação: Trabalhando Salário: 2.500,00
8781 DIAS NORMAIS 30,00 2.500,00 P 998 I.N.S.S. 8,03 200,68 D
Empr.: 23 FABIOLA DE SOUSA LIMA Situação: Trabalhando Salário: 2.638,25
Empr.: 16 GILDSON PATTRICK Situação: Trabalhando Salário: 1.827,05
Empr.: 17 KARINE BATISTA Situação: Trabalhando Salário: 1.827,05
Empr.: 9 MARLON ANDERSON Situação: Trabalhando Salário: 2.687,75
Empr.: 19 MAURO DE SOUSA Situação: Trabalhando Salário: 2.471,89
Empr.: 18 RICARDO PAIVA NETO Situação: Trabalhando Salário: 2.471,89
Empr.: 21 ROBERTA CAMARANO Situação: Trabalhando Salário: 5.445,38
Empr.: 22 SÂMIA MARCIA Situação: Férias Salário: 3.370,76
Empr.: 14 SUZANE CRISTINA Situação: Trabalhando Salário: 2.687,75
Contr: 2 JOHHANES AUGUSTO GOMES Situação: Trabalhando Vínculo: Diretor
Cargo: 5 DIRETOR ADMINISTRATIVO Salário: 5.815,04
100 PRO-LABORE a 5.815,04 5.815,04 P 843 INSS EMPREGADOR 11,00 639,65 D
Total Geral Proventos: 33.136,20 Total Geral Descontos: 3.637,10
Resumo por Rubrica
100 PRO-LABORE a 5.815,04 5.815,04 P 843 INSS EMPREGADOR 11,00 639,65 D
8781 DIAS NORMAIS 294,00 27.253,62 P 998 I.N.S.S. 82,12 2.307,68 D
Salário contribuição empregados: 27.253,62 Base do FGTS: 27.253,62
Salário contribuição contribuintes: 5.815,04 Valor do FGTS: 2.180,28
No. Contribuintes: 1
`;

describe("parseFolha", () => {
  const dados = parseFolha(TEXTO_FOLHA);

  it("extrai a competência", () => {
    expect(dados.competencia).toBe("2026-05");
  });

  it("extrai o pró-labore do sócio (sem duplicar pelo resumo)", () => {
    expect(dados.socios).toHaveLength(1);
    expect(dados.socios[0]).toBeCloseTo(5815.04, 2);
  });

  it("conta a quantidade de funcionários pelos blocos Empr.:", () => {
    expect(dados.qtdFuncionarios).toBe(10);
  });

  it("extrai a folha bruta (salário contribuição empregados)", () => {
    expect(dados.folhaPagamento).toBeCloseTo(27253.62, 2);
  });

  it("extrai o valor do FGTS como referência", () => {
    expect(dados.valorFGTS).toBeCloseTo(2180.28, 2);
  });

  it("sem avisos quando tudo é encontrado", () => {
    expect(dados.avisos).toHaveLength(0);
  });

  it("extrai múltiplos sócios quando há mais de um contribuinte", () => {
    const doisSocios = TEXTO_FOLHA.replace(
      "Total Geral Proventos:",
      "Contr: 3 OUTRO SOCIO Vínculo: Diretor 100 PRO-LABORE a 3.000,00 3.000,00 P Total Geral Proventos:"
    );
    const d = parseFolha(doisSocios);
    expect(d.socios).toHaveLength(2);
    expect(d.socios[1]).toBeCloseTo(3000, 2);
  });

  it("usa Base do FGTS como fallback da folha", () => {
    const semSalarioContrib = TEXTO_FOLHA.replace("Salário contribuição empregados: 27.253,62", "");
    const d = parseFolha(semSalarioContrib);
    expect(d.folhaPagamento).toBeCloseTo(27253.62, 2);
    expect(d.avisos.some((a) => a.includes("Base do FGTS"))).toBe(true);
  });

  it("retorna avisos para texto sem dados, sem quebrar", () => {
    const d = parseFolha("qualquer documento");
    expect(d.socios).toHaveLength(0);
    expect(d.qtdFuncionarios).toBe(0);
    expect(d.avisos.length).toBeGreaterThan(0);
  });
});
