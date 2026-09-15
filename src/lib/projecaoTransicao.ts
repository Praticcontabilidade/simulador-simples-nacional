import {
  aliquotaReferenciaIVA,
  type ParametrosReforma,
  type ResultadoReforma,
} from "./calculosReformaHibrido";

/**
 * Projecao da transicao da reforma tributaria, de 2026 a 2033.
 *
 * Regra aplicada:
 * - 2026: sistema antigo integral; CBS/IBS sem efeito liquido.
 * - 2027 e 2028: PIS/COFINS extintos e substituidos pela CBS; o IBS nao entra.
 * - 2029 em diante: o sistema antigo cai 10% ao ano de forma acumulativa
 *   (x 0,9 a cada ano) enquanto IBS e CBS avancam sobre a base migrada,
 *   fechando 100% em 2033.
 *
 * Nao existe parametro proprio aqui: aliquotas e fracoes vem do mesmo objeto
 * ParametrosReforma que alimenta o resto do modulo da Reforma.
 */

export const ANO_INICIAL = 2026;
export const ANO_FINAL = 2033;
/** Primeiro ano em que o sistema antigo comeca a recuar. */
const ANO_INICIO_RECUO = 2029;
const FATOR_RECUO_ANUAL = 0.9;

export type CenarioProjecao = "unificado" | "hibrido";

export interface LinhaProjecaoAno {
  ano: number;
  sistemaAntigo: number;
  ibs: number;
  cbs: number;
  total: number;
  /** Fracao: 0,12 = +12% em relacao a 2026. */
  variacaoVs2026: number;
}

/**
 * Quanto do sistema antigo ainda resta no ano, como fracao do valor de 2028.
 * 2026-2028 = 1 (integral); 2029..2032 = 0,9 elevado aos anos decorridos;
 * 2033 = 0, quando o IVA passa a ser pleno.
 */
function fracaoAntigaRemanescente(ano: number): number {
  if (ano >= ANO_FINAL) return 0;
  if (ano < ANO_INICIO_RECUO) return 1;
  return Math.pow(FATOR_RECUO_ANUAL, ano - (ANO_INICIO_RECUO - 1));
}

/** Avanco do IBS sobre a base migrada: complemento do recuo do sistema antigo. */
function progressoIBS(ano: number): number {
  if (ano < ANO_INICIO_RECUO) return 0;
  return 1 - fracaoAntigaRemanescente(ano);
}

/** CBS entra integralmente em 2027, quando PIS/COFINS sao extintos. */
function progressoCBS(ano: number): number {
  return ano >= 2027 ? 1 : 0;
}

export interface EntradaProjecao {
  resultado: ResultadoReforma;
  parametros: ParametrosReforma;
  cenario: CenarioProjecao;
  faturamentoMes: number;
}

export interface ResultadoProjecao {
  linhas: LinhaProjecaoAno[];
  totalBase2026: number;
  /** Divisao IBS/CBS usada para repartir a base migrada. */
  participacaoIBS: number;
  participacaoCBS: number;
}

export function projetarTransicao({
  resultado,
  parametros,
  cenario,
  faturamentoMes,
}: EntradaProjecao): ResultadoProjecao {
  const aliquotaTotal = aliquotaReferenciaIVA(parametros);

  // A fracao do DAS que vira IBS (antigo ICMS/ISS) e a que vira CBS (antigo
  // PIS/COFINS) e repartida na proporcao das aliquotas de referencia — mesma
  // fonte usada pelo restante do modulo, para nao criar um parametro novo.
  const participacaoCBS = aliquotaTotal > 0 ? parametros.aliquotaCBS / aliquotaTotal : 0;
  const participacaoIBS = aliquotaTotal > 0 ? parametros.aliquotaIBS / aliquotaTotal : 0;

  const faturamentoAnual = Math.max(0, faturamentoMes) * 12;

  // Base de cada cenario. Em ambos, o total de 2026 reproduz exatamente o
  // resultado mensal ja calculado no modulo, multiplicado por 12.
  let antigoEm2026: number;
  let migravelDoAntigo: number;
  let ivaEm2026: number;

  if (cenario === "unificado") {
    // Cenario A: tudo dentro do DAS; a parcela de IBS/CBS ainda esta embutida.
    antigoEm2026 = resultado.cargaUnificada * 12;
    migravelDoAntigo = resultado.ibsCbsEmbutidoNoDAS * 12;
    ivaEm2026 = 0;
  } else {
    // Cenario B: IBS/CBS ja recolhidos por fora desde 2026; o que resta do DAS
    // (mais o custo de conformidade) e o "sistema antigo" que ainda vai recuar.
    antigoEm2026 = (resultado.dasReduzido + resultado.custoConformidade) * 12;
    migravelDoAntigo = 0;
    ivaEm2026 = resultado.ibsCbsARecolher * 12;
  }

  // IVA pleno de 2033: faturamento a aliquota de saida (com redutor setorial).
  const ivaPleno = faturamentoAnual * resultado.aliquotaSaida;
  const ivaPlenoIBS = ivaPleno * participacaoIBS;
  const ivaPlenoCBS = ivaPleno * participacaoCBS;

  const ivaInicialIBS = ivaEm2026 * participacaoIBS;
  const ivaInicialCBS = ivaEm2026 * participacaoCBS;

  const naoMigravel = antigoEm2026 - migravelDoAntigo;
  const migravelIBS = migravelDoAntigo * participacaoIBS;
  const migravelCBS = migravelDoAntigo * participacaoCBS;

  const linhas: LinhaProjecaoAno[] = [];
  for (let ano = ANO_INICIAL; ano <= ANO_FINAL; ano++) {
    const pIBS = progressoIBS(ano);
    const pCBS = progressoCBS(ano);

    // O recuo de 10% ao ano incide sobre a parcela MIGRAVEL do sistema antigo
    // (ICMS/ISS -> IBS e PIS/COFINS -> CBS), que e o que a reforma extingue.
    // IRPJ, CSLL e CPP nao sao alcancados pela reforma do consumo e seguem
    // sendo devidos depois de 2033, por isso nao entram na curva de recuo.
    const sistemaAntigo =
      naoMigravel + migravelIBS * (1 - pIBS) + migravelCBS * (1 - pCBS);

    // O IVA parte do que ja e recolhido por fora em 2026 e avanca ate o pleno.
    const ibs = ivaInicialIBS + (ivaPlenoIBS - ivaInicialIBS) * pIBS;
    const cbs = ivaInicialCBS + (ivaPlenoCBS - ivaInicialCBS) * pCBS;

    linhas.push({ ano, sistemaAntigo, ibs, cbs, total: sistemaAntigo + ibs + cbs, variacaoVs2026: 0 });
  }

  const totalBase2026 = linhas[0].total;
  for (const linha of linhas) {
    linha.variacaoVs2026 = totalBase2026 > 0 ? linha.total / totalBase2026 - 1 : 0;
  }

  return { linhas, totalBase2026, participacaoIBS, participacaoCBS };
}

export const TEXTO_METODOLOGIA =
  "Em 2026 o sistema antigo é mantido integralmente. Em 2027 e 2028, PIS/COFINS são " +
  "substituídos pela CBS; o IBS ainda não entra. A partir de 2029, o sistema antigo reduz " +
  "10% ao ano de forma acumulativa, e IBS + CBS avançam sobre a base migrada, chegando a " +
  "100% em 2033. Os cálculos refletem a carga bruta, sem deduzir créditos individuais.";

export const TEXTO_LEITURA =
  "Leia os totais como CARGA BRUTA do novo sistema: o IBS e a CBS são calculados pelas " +
  "alíquotas de referência sobre o faturamento, sem abater os créditos das compras e " +
  "contratações da empresa. É por isso que a projeção sobe — no IVA, é o crédito que traz a " +
  "carga para baixo, e ele depende das despesas de cada empresa. Use o simulador de créditos " +
  "por categoria de despesa para dimensionar esse abatimento.";

export const TEXTO_RESSALVA =
  "O recuo de 10% ao ano incide sobre a parcela do sistema antigo que a reforma extingue " +
  "(ICMS e ISS, que viram IBS; PIS e COFINS, que viram CBS). IRPJ, CSLL e a contribuição " +
  "previdenciária patronal não são alcançados pela reforma do consumo e continuam devidos " +
  "depois de 2033 — por isso a coluna “Sistema antigo” não chega a zero.";
