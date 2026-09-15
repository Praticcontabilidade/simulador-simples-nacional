import parametrosJson from "../../parametros-reforma.json";
import { identificarFaixa, calcularAliquotaEfetiva, calcularDASBruto, type Anexo } from "./calculos";

export type { Anexo };

/**
 * Reforma Tributária (LC 214/2025, ajustada pela LC 227/2026): empresas do Simples
 * podem optar por recolher IBS e CBS FORA do DAS, pelo regime regular de débito e
 * crédito ("regime híbrido"). Este módulo compara os dois cenários.
 *
 * Cenário A (DAS unificado): IBS/CBS embutidos na alíquota reduzida do Simples;
 * não há crédito sobre insumos e o crédito repassado ao cliente é limitado ao embutido.
 * Cenário B (híbrido): IBS/CBS por fora, à alíquota cheia, com crédito integral sobre
 * insumos e crédito integral repassado ao cliente, ao custo de maior conformidade.
 */

export interface ParametrosReforma {
  versao: string;
  aliquotaIBS: number;
  aliquotaCBS: number;
  custoConformidadeMensal: number;
  percentualCapturaCredito: number;
  faixaLimitrofe: number;
  limiteIbsDentroDoSimples: number;
  fracaoIbsCbsNoDAS: Record<Anexo, number>;
  observacoes: string[];
}

export const parametrosReformaPadrao = parametrosJson as unknown as ParametrosReforma;

export type Recomendacao =
  | "HIBRIDO_CARGA"
  | "HIBRIDO_CREDITO"
  | "LIMITROFE"
  | "MANTER_DAS";

export interface EntradaReforma {
  anexo: Anexo;
  rbt12: number;
  faturamentoMes: number;
  /** Compras/insumos TRIBUTÁVEIS no mês */
  comprasInsumosMes: number;
  /** 0..1 — parcela vendida a PJ do regime regular */
  percentualB2B: number;
  /** 0..1 — 0 = sem redução; 0.6 = redução de 60% */
  redutorSetorial: number;
}

export interface ResultadoReforma {
  // base
  aliquotaEfetivaSimples: number;
  dasBruto: number;
  fracaoIbsCbsNoDAS: number;
  ibsCbsEmbutidoNoDAS: number;
  dasReduzido: number;
  aliquotaSaida: number;
  aliquotaEntrada: number;

  // cenário A — unificado
  cargaUnificada: number;
  creditoAoClienteUnificado: number;
  ibsCbsInsumosNaoRecuperado: number;

  // cenário B — híbrido
  debitoIbsCbs: number;
  creditoIbsCbs: number;
  ibsCbsARecolher: number;
  saldoCredorAcumulado: number;
  custoConformidade: number;
  cargaHibrida: number;
  creditoAoClienteHibrido: number;

  // comparação
  deltaCargaPropria: number;
  ganhoCreditoAoCliente: number;
  ganhoCapturavel: number;
  vantagemLiquida: number;
  recomendacao: Recomendacao;
  alertaLimiteRBT12: boolean;
}

export interface PontoEquilibrio {
  valor: number | null;
  atingivel: boolean;
  motivo?: string;
}

/** Normaliza valores negativos/NaN para 0 e frações para o intervalo [0, 1]. */
function naoNegativo(valor: number): number {
  return Number.isFinite(valor) && valor > 0 ? valor : 0;
}

function fracao(valor: number): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  return valor > 1 ? 1 : valor;
}

function normalizarEntrada(entrada: EntradaReforma): EntradaReforma {
  return {
    anexo: entrada.anexo,
    rbt12: naoNegativo(entrada.rbt12),
    faturamentoMes: naoNegativo(entrada.faturamentoMes),
    comprasInsumosMes: naoNegativo(entrada.comprasInsumosMes),
    percentualB2B: fracao(entrada.percentualB2B),
    redutorSetorial: fracao(entrada.redutorSetorial),
  };
}

/**
 * Aliquota de referencia do IVA dual = IBS + CBS. Fonte unica para todos os
 * modulos que precisam do percentual total (regime hibrido, creditos por
 * categoria de despesa): reflete o que estiver no painel de parametros.
 */
export function aliquotaReferenciaIVA(parametros: ParametrosReforma): number {
  return naoNegativo(parametros.aliquotaIBS) + naoNegativo(parametros.aliquotaCBS);
}

export function calcularReformaHibrido(
  entrada: EntradaReforma,
  parametros: ParametrosReforma
): ResultadoReforma {
  const e = normalizarEntrada(entrada);

  const aliquotaReferencia = aliquotaReferenciaIVA(parametros);
  const custoConformidadeMensal = naoNegativo(parametros.custoConformidadeMensal);
  const percentualCapturaCredito = fracao(parametros.percentualCapturaCredito);
  const faixaLimitrofe = naoNegativo(parametros.faixaLimitrofe);

  // Base — reaproveita integralmente a lógica do Simples Nacional
  const faixa = identificarFaixa(e.rbt12, e.anexo);
  const aliquotaEfetivaSimples = faixa ? calcularAliquotaEfetiva(e.rbt12, faixa) : 0;
  const dasBruto = calcularDASBruto(aliquotaEfetivaSimples, e.faturamentoMes);

  const fracaoIbsCbsNoDAS = fracao(parametros.fracaoIbsCbsNoDAS[e.anexo]);
  const ibsCbsEmbutidoNoDAS = dasBruto * fracaoIbsCbsNoDAS;
  const dasReduzido = dasBruto * (1 - fracaoIbsCbsNoDAS);

  const aliquotaSaida = aliquotaReferencia * (1 - e.redutorSetorial);
  const aliquotaEntrada = aliquotaReferencia;

  // Cenário A — DAS unificado
  const cargaUnificada = dasBruto;
  const creditoAoClienteUnificado = ibsCbsEmbutidoNoDAS;
  const ibsCbsInsumosNaoRecuperado = e.comprasInsumosMes * aliquotaEntrada;

  // Cenário B — regime híbrido
  const debitoIbsCbs = e.faturamentoMes * aliquotaSaida;
  const creditoIbsCbs = e.comprasInsumosMes * aliquotaEntrada;
  const ibsCbsARecolher = Math.max(debitoIbsCbs - creditoIbsCbs, 0);
  const saldoCredorAcumulado = Math.max(creditoIbsCbs - debitoIbsCbs, 0);
  const custoConformidade = custoConformidadeMensal;
  const cargaHibrida = dasReduzido + ibsCbsARecolher + custoConformidade;
  const creditoAoClienteHibrido = debitoIbsCbs;

  // Comparação
  const deltaCargaPropria = cargaHibrida - cargaUnificada;
  const ganhoCreditoAoCliente = creditoAoClienteHibrido - creditoAoClienteUnificado;
  const ganhoCapturavel = ganhoCreditoAoCliente * e.percentualB2B * percentualCapturaCredito;
  const vantagemLiquida = cargaUnificada - cargaHibrida + ganhoCapturavel;

  let recomendacao: Recomendacao;
  if (cargaHibrida <= cargaUnificada) {
    recomendacao = "HIBRIDO_CARGA";
  } else if (vantagemLiquida > 0) {
    recomendacao = "HIBRIDO_CREDITO";
  } else if (vantagemLiquida >= -faixaLimitrofe * cargaUnificada) {
    recomendacao = "LIMITROFE";
  } else {
    recomendacao = "MANTER_DAS";
  }

  return {
    aliquotaEfetivaSimples,
    dasBruto,
    fracaoIbsCbsNoDAS,
    ibsCbsEmbutidoNoDAS,
    dasReduzido,
    aliquotaSaida,
    aliquotaEntrada,
    cargaUnificada,
    creditoAoClienteUnificado,
    ibsCbsInsumosNaoRecuperado,
    debitoIbsCbs,
    creditoIbsCbs,
    ibsCbsARecolher,
    saldoCredorAcumulado,
    custoConformidade,
    cargaHibrida,
    creditoAoClienteHibrido,
    deltaCargaPropria,
    ganhoCreditoAoCliente,
    ganhoCapturavel,
    vantagemLiquida,
    recomendacao,
    alertaLimiteRBT12: e.rbt12 > parametros.limiteIbsDentroDoSimples,
  };
}

/**
 * % mínimo de faturamento B2B para que a vantagem líquida chegue a zero.
 * A carga híbrida não depende do %B2B, então vantagemLiquida(b2b) é linear:
 *   vantagem = (cargaUnificada - cargaHibrida) + ganhoCredito * captura * b2b
 */
export function b2bMinimoParaCompensar(
  entrada: EntradaReforma,
  parametros: ParametrosReforma
): PontoEquilibrio {
  const r = calcularReformaHibrido(entrada, parametros);
  const captura = fracao(parametros.percentualCapturaCredito);
  const denominador = r.ganhoCreditoAoCliente * captura;

  if (denominador === 0) {
    return { valor: null, atingivel: false, motivo: "sem ganho de crédito a capturar" };
  }
  if (denominador < 0) {
    return {
      valor: null,
      atingivel: false,
      motivo:
        "o crédito repassado ao cliente diminui no regime híbrido — aumentar o B2B piora o resultado",
    };
  }

  const b2b = (r.cargaHibrida - r.cargaUnificada) / denominador;
  if (b2b <= 0) return { valor: 0, atingivel: true };
  if (b2b > 1) {
    return {
      valor: null,
      atingivel: false,
      motivo: "não compensa nem com 100% de faturamento B2B",
    };
  }
  return { valor: b2b, atingivel: true };
}

/**
 * Volume mínimo de insumos tributáveis no mês para zerar a vantagem líquida,
 * na região em que o débito supera o crédito (sem acúmulo de saldo credor):
 *   credito* = custoConformidade + debito - ibsCbsEmbutidoNoDAS - ganhoCapturavel
 */
export function insumosMinimosParaCompensar(
  entrada: EntradaReforma,
  parametros: ParametrosReforma
): PontoEquilibrio {
  const r = calcularReformaHibrido(entrada, parametros);

  if (r.aliquotaEntrada <= 0) {
    return {
      valor: null,
      atingivel: false,
      motivo: "alíquota de referência de IBS/CBS zerada — sem crédito possível",
    };
  }

  const creditoNecessario =
    r.custoConformidade + r.debitoIbsCbs - r.ibsCbsEmbutidoNoDAS - r.ganhoCapturavel;
  const insumos = creditoNecessario / r.aliquotaEntrada;

  if (insumos <= 0) return { valor: 0, atingivel: true };
  if (insumos * r.aliquotaEntrada > r.debitoIbsCbs) {
    return {
      valor: null,
      atingivel: false,
      motivo: "exigiria crédito superior ao débito — acumularia saldo credor",
    };
  }
  return { valor: insumos, atingivel: true };
}

export interface LinhaSensibilidade {
  percentualB2B: number;
  vantagemLiquida: number;
  recomendacao: Recomendacao;
}

/** Vantagem líquida em 0%, 25%, 50%, 75% e 100% de faturamento B2B. */
export function tabelaSensibilidade(
  entrada: EntradaReforma,
  parametros: ParametrosReforma
): LinhaSensibilidade[] {
  return [0, 0.25, 0.5, 0.75, 1].map((percentualB2B) => {
    const r = calcularReformaHibrido({ ...entrada, percentualB2B }, parametros);
    return {
      percentualB2B,
      vantagemLiquida: r.vantagemLiquida,
      recomendacao: r.recomendacao,
    };
  });
}

export const TEXTO_RECOMENDACAO: Record<Recomendacao, string> = {
  HIBRIDO_CARGA: "Regime híbrido — vantagem direta na carga tributária",
  HIBRIDO_CREDITO: "Regime híbrido — vantagem via crédito repassado ao cliente B2B",
  LIMITROFE: "Resultado limítrofe — exige simulação detalhada e negociação de preço",
  MANTER_DAS: "Manter o DAS unificado",
};
