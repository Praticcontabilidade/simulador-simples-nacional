import { aliquotaReferenciaIVA, type ParametrosReforma } from "./calculosReformaHibrido";
import { parametrosLR } from "./calculosLucroReal";

/**
 * Compara o credito gerado pelas despesas no regime ATUAL contra o credito que
 * as mesmas despesas gerariam no IVA dual (IBS/CBS).
 *
 * A aliquota do IVA vem sempre de aliquotaReferenciaIVA(parametros), a mesma
 * fonte que alimenta o modulo da Reforma: editar o parametro la muda o calculo
 * daqui. O credito de hoje no Lucro Real usa PIS/COFINS nao cumulativos
 * (1,65% + 7,6%) de parametros-lucro-real.json, tambem sem duplicacao.
 */

export type RegimeAtual = "simples" | "presumido" | "real";

export interface CategoriaDespesa {
  id: string;
  label: string;
  /**
   * Sugestao padrao de credito de PIS/COFINS hoje no Lucro Real. E apenas o
   * ponto de partida: o usuario pode marcar ou desmarcar qualquer categoria na
   * tela, porque o direito depende do teste de essencialidade e relevancia do
   * insumo (STJ, Tema 779) e da atividade da empresa.
   */
  geraCreditoLucroReal: boolean;
}

export const CATEGORIAS_DESPESA: CategoriaDespesa[] = [
  { id: "aluguel", label: "Aluguel", geraCreditoLucroReal: true },
  { id: "energiaEletrica", label: "Energia elétrica", geraCreditoLucroReal: true },
  { id: "servicosTI", label: "Serviços de TI", geraCreditoLucroReal: false },
  { id: "consultorias", label: "Consultorias", geraCreditoLucroReal: false },
  { id: "freteTransporte", label: "Frete/Transporte", geraCreditoLucroReal: true },
  { id: "materialEscritorio", label: "Material de escritório", geraCreditoLucroReal: false },
  { id: "telefoniaInternet", label: "Telefonia/Internet", geraCreditoLucroReal: false },
  { id: "manutencaoEquipamentos", label: "Manutenção de equipamentos", geraCreditoLucroReal: true },
  { id: "outras", label: "Outras despesas creditáveis", geraCreditoLucroReal: false },
];

export interface InfoRegime {
  label: string;
  nota: string;
}

export const REGIMES_CREDITO: Record<RegimeAtual, InfoRegime> = {
  simples: {
    label: "Simples Nacional",
    nota:
      "No Simples Nacional a empresa não se credita de PIS/COFINS nem de ICMS: os tributos já vêm " +
      "embutidos na alíquota única do DAS. Por isso o crédito atual é R$ 0,00 em todas as categorias.",
  },
  presumido: {
    label: "Lucro Presumido",
    nota:
      "No Lucro Presumido, PIS e COFINS são cumulativos (0,65% e 3%), regime que não admite crédito " +
      "sobre as entradas. Por isso o crédito atual é R$ 0,00 em todas as categorias.",
  },
  real: {
    label: "Lucro Real",
    nota:
      "No Lucro Real, PIS e COFINS são não cumulativos e geram crédito de 9,25% (1,65% + 7,6%), mas " +
      "apenas sobre despesas enquadradas como insumo ou expressamente previstas em lei — como aluguel " +
      "pago a PJ, energia elétrica, fretes e manutenção ligada à produção. Serviços administrativos, " +
      "consultorias e material de escritório, em regra, ficam de fora.",
  },
};

/** Credito de PIS/COFINS nao cumulativo: 1,65% + 7,6% = 9,25%. */
export function aliquotaCreditoLucroReal(): number {
  return parametrosLR.pisNaoCumulativo + parametrosLR.cofinsNaoCumulativo;
}

export interface LinhaCredito {
  categoria: CategoriaDespesa;
  valor: number;
  /** Se esta categoria esta marcada como creditavel no regime atual. */
  creditavelHoje: boolean;
  creditoHoje: number;
  creditoIVA: number;
  diferenca: number;
}

export interface ResultadoCreditos {
  linhas: LinhaCredito[];
  /** Aliquota aplicada no regime atual (0 para Simples e Presumido). */
  aliquotaCreditoHoje: number;
  aliquotaIVA: number;
  totalDespesas: number;
  totalCreditoHoje: number;
  totalCreditoIVA: number;
  diferencaMensal: number;
  economiaAnual: number;
}

function naoNegativo(valor: number): number {
  return Number.isFinite(valor) && valor > 0 ? valor : 0;
}

/** Mapa padrao de categorias creditaveis hoje no Lucro Real. */
export function creditaveisPadrao(): Record<string, boolean> {
  return Object.fromEntries(CATEGORIAS_DESPESA.map((c) => [c.id, c.geraCreditoLucroReal]));
}

export function calcularCreditos(
  valores: Record<string, number>,
  regimeAtual: RegimeAtual,
  parametros: ParametrosReforma,
  /** Sobrescreve quais categorias geram credito hoje; ausente = padrao do catalogo. */
  creditaveisHoje?: Record<string, boolean>
): ResultadoCreditos {
  const aliquotaIVA = aliquotaReferenciaIVA(parametros);
  const aliquotaCreditoHoje = regimeAtual === "real" ? aliquotaCreditoLucroReal() : 0;

  const linhas: LinhaCredito[] = CATEGORIAS_DESPESA.map((categoria) => {
    const valor = naoNegativo(valores[categoria.id]);
    // No IVA toda despesa com IBS/CBS destacado na nota gera credito.
    const creditoIVA = valor * aliquotaIVA;
    const creditavelHoje = creditaveisHoje?.[categoria.id] ?? categoria.geraCreditoLucroReal;
    const creditoHoje = creditavelHoje ? valor * aliquotaCreditoHoje : 0;
    return {
      categoria,
      valor,
      creditavelHoje,
      creditoHoje,
      creditoIVA,
      diferenca: creditoIVA - creditoHoje,
    };
  });

  const totalDespesas = linhas.reduce((soma, l) => soma + l.valor, 0);
  const totalCreditoHoje = linhas.reduce((soma, l) => soma + l.creditoHoje, 0);
  const totalCreditoIVA = linhas.reduce((soma, l) => soma + l.creditoIVA, 0);
  const diferencaMensal = totalCreditoIVA - totalCreditoHoje;

  return {
    linhas,
    aliquotaCreditoHoje,
    aliquotaIVA,
    totalDespesas,
    totalCreditoHoje,
    totalCreditoIVA,
    diferencaMensal,
    economiaAnual: diferencaMensal * 12,
  };
}
