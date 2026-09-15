import { type ParametrosReforma } from "./calculosReformaHibrido";

/**
 * Calculo do IBS/CBS de UMA operacao avulsa, sem rodar a simulacao completa.
 *
 * As aliquotas vem do mesmo ParametrosReforma que alimenta o modulo da
 * Reforma — nao ha parametro proprio aqui.
 */

export type RegimeOperacao = "padrao" | "reducao60" | "reducao30" | "isencao";

export interface InfoRegimeOperacao {
  label: string;
  /** Multiplicador aplicado a aliquota cheia. */
  fator: number;
  nota: string;
}

export const REGIMES_OPERACAO: Record<RegimeOperacao, InfoRegimeOperacao> = {
  padrao: {
    label: "Padrão",
    fator: 1,
    nota: "Alíquota cheia de referência, sem redutor setorial.",
  },
  reducao60: {
    label: "Redução 60%",
    fator: 0.4,
    nota: "Reduz a alíquota em 60% — restam 40% da alíquota cheia.",
  },
  reducao30: {
    label: "Redução 30%",
    fator: 0.7,
    nota: "Reduz a alíquota em 30% — restam 70% da alíquota cheia.",
  },
  isencao: {
    label: "Isenção",
    fator: 0,
    nota: "Operação isenta: não há IBS nem CBS a destacar na nota.",
  },
};

export interface ResultadoOperacaoIVA {
  /** Aliquotas efetivamente aplicadas, ja com o fator do regime. */
  aliquotaIBS: number;
  aliquotaCBS: number;
  aliquotaTotal: number;
  fatorRegime: number;

  debitoIBS: number;
  debitoCBS: number;
  debitoTotal: number;

  creditoACompensar: number;
  valorARecolher: number;

  // Composicao da nota fiscal
  baseOperacao: number;
  /** Destaque na nota: sempre o debito cheio, sem abater credito. */
  ibsCbsADestacar: number;
  totalNotaFiscal: number;
}

export interface EntradaOperacaoIVA {
  valorOperacao: number;
  regime: RegimeOperacao;
  /** Fracao 0..1 do valor da operacao correspondente a despesas creditaveis. */
  percentualDespesasCreditaveis: number;
  parametros: ParametrosReforma;
}

function naoNegativo(valor: number): number {
  return Number.isFinite(valor) && valor > 0 ? valor : 0;
}

function fracao(valor: number): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  return Math.min(valor, 1);
}

export function calcularOperacaoIVA({
  valorOperacao,
  regime,
  percentualDespesasCreditaveis,
  parametros,
}: EntradaOperacaoIVA): ResultadoOperacaoIVA {
  const base = naoNegativo(valorOperacao);
  const fatorRegime = REGIMES_OPERACAO[regime].fator;

  const aliquotaIBS = naoNegativo(parametros.aliquotaIBS) * fatorRegime;
  const aliquotaCBS = naoNegativo(parametros.aliquotaCBS) * fatorRegime;
  const aliquotaTotal = aliquotaIBS + aliquotaCBS;

  const debitoIBS = base * aliquotaIBS;
  const debitoCBS = base * aliquotaCBS;
  const debitoTotal = debitoIBS + debitoCBS;

  // Credito estimado sobre a parcela creditavel da propria operacao.
  const creditoACompensar = base * fracao(percentualDespesasCreditaveis) * aliquotaTotal;

  // O destaque na nota e sempre o debito cheio: o credito e compensado na
  // apuracao, nao abatido do documento fiscal.
  const ibsCbsADestacar = debitoTotal;

  return {
    aliquotaIBS,
    aliquotaCBS,
    aliquotaTotal,
    fatorRegime,
    debitoIBS,
    debitoCBS,
    debitoTotal,
    creditoACompensar,
    valorARecolher: debitoTotal - creditoACompensar,
    baseOperacao: base,
    ibsCbsADestacar,
    totalNotaFiscal: base + ibsCbsADestacar,
  };
}
