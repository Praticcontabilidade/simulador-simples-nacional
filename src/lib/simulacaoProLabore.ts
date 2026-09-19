import {
  calcularAliquotaEfetiva,
  calcularDASBruto,
  calcularProLaboreSocios,
  identificarFaixa,
  parametros,
} from "./calculos";

/**
 * "E se o pro-labore mudar?" — efeito de um novo pro-labore no Fator R, no
 * Anexo (III ou V) e na carga total ao longo dos 12 meses seguintes.
 *
 * Premissas:
 * - O Fator R de cada mes usa a folha dos 12 meses ANTERIORES (janela movel):
 *   o novo pro-labore so pesa integralmente a partir do 13o mes. Por isso a
 *   transicao e mostrada mes a mes.
 * - Faturamento e RBT12 ficam constantes no periodo.
 * - "Hoje" e o cenario estabilizado com o pro-labore atual mantido 12 meses.
 * - Carga total = DAS + INSS dos socios + IRRF dos socios. No Anexo III e no V a
 *   CPP patronal esta dentro do DAS, entao nao ha encargo patronal extra.
 * - O DAS e o bruto, sem retencoes na fonte ou substituicao tributaria.
 */

export type AnexoFatorR = "III" | "V";

export interface EntradaSimulacaoProLabore {
  rbt12: number;
  faturamentoMes: number;
  /** Folha mensal de funcionarios (0 se nao houver). */
  folhaFuncionariosMes: number;
  /** Pro-labore atual de cada socio (zeros se a empresa nao paga). */
  prolaboreAtualPorSocio: number[];
  /** Novo pro-labore mensal, somando todos os socios. */
  prolaboreSimuladoTotal: number;
}

export interface CenarioProLabore {
  prolaboreMensal: number;
  prolaborePorSocio: number[];
  folha12: number;
  fatorR: number;
  anexo: AnexoFatorR;
  dasAnexoIII: number;
  dasAnexoV: number;
  das: number;
  inssSocios: number;
  irrfSocios: number;
  liquidoSocios: number;
  /** DAS + INSS + IRRF dos socios, no mes. */
  cargaMensal: number;
}

export interface MesTransicao {
  mes: number;
  folha12: number;
  fatorR: number;
  anexo: AnexoFatorR;
  das: number;
  cargaMensal: number;
  /** Carga de hoje menos a carga do mes (positivo = economia). */
  economia: number;
}

export interface ResultadoSimulacaoProLabore {
  hoje: CenarioProLabore;
  /** Cenario estabilizado: novo pro-labore ja cobrindo os 12 meses da janela. */
  simulado: CenarioProLabore;
  transicao: MesTransicao[];
  /** Primeiro mes (1 a 12) com Fator R >= 28%; 13 = so apos a janela completa; null = nunca. */
  mesQueAtinge28: number | null;
  economia12Meses: number;
  economiaMensalEstabilizada: number;
  /** Pro-labore mensal total minimo para o Fator R estabilizado chegar a 28%. */
  prolaboreMinimo28: number;
  limiteFatorR: number;
}

function naoNegativo(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** DAS bruto do mes para o anexo informado. */
export function dasDoAnexo(anexo: AnexoFatorR, rbt12: number, faturamentoMes: number): number {
  const faixa = identificarFaixa(rbt12, anexo);
  if (!faixa) return 0;
  return calcularDASBruto(calcularAliquotaEfetiva(rbt12, faixa), faturamentoMes);
}

export function anexoPeloFatorR(fatorR: number): AnexoFatorR {
  return fatorR >= parametros.fatorRLimite ? "III" : "V";
}

/**
 * Reparte o novo total entre os socios na mesma proporcao de hoje; se ninguem
 * recebe pro-labore hoje, divide igualmente.
 */
export function distribuirProLabore(atuais: number[], total: number): number[] {
  const quantidade = Math.max(atuais.length, 1);
  const alvo = naoNegativo(total);
  const somaAtual = atuais.reduce((a, v) => a + naoNegativo(v), 0);
  if (somaAtual <= 0) return Array(quantidade).fill(alvo / quantidade);
  return atuais.map((v) => (naoNegativo(v) / somaAtual) * alvo);
}

function fatorR(folha12: number, rbt12: number): number {
  return rbt12 > 0 ? folha12 / rbt12 : 0;
}

function montarCenario(
  prolaborePorSocio: number[],
  folhaFuncionariosMes: number,
  rbt12: number,
  faturamentoMes: number
): CenarioProLabore {
  const prolaboreMensal = prolaborePorSocio.reduce((a, v) => a + v, 0);
  const folha12 = (prolaboreMensal + folhaFuncionariosMes) * 12;
  const fr = fatorR(folha12, rbt12);
  const anexo = anexoPeloFatorR(fr);
  const dasAnexoIII = dasDoAnexo("III", rbt12, faturamentoMes);
  const dasAnexoV = dasDoAnexo("V", rbt12, faturamentoMes);
  const das = anexo === "III" ? dasAnexoIII : dasAnexoV;

  // Anexo passado so influencia a CPP do Anexo IV, que nao se aplica aqui.
  const pl = calcularProLaboreSocios(prolaborePorSocio, prolaboreMensal > 0, "III");

  return {
    prolaboreMensal,
    prolaborePorSocio,
    folha12,
    fatorR: fr,
    anexo,
    dasAnexoIII,
    dasAnexoV,
    das,
    inssSocios: pl.inssTotal,
    irrfSocios: pl.irrfTotal,
    liquidoSocios: pl.liquidoTotal,
    cargaMensal: das + pl.inssTotal + pl.irrfTotal,
  };
}

export function simularProLabore(entrada: EntradaSimulacaoProLabore): ResultadoSimulacaoProLabore {
  const rbt12 = naoNegativo(entrada.rbt12);
  const faturamentoMes = naoNegativo(entrada.faturamentoMes);
  const folhaFunc = naoNegativo(entrada.folhaFuncionariosMes);
  const atuais = entrada.prolaboreAtualPorSocio.length
    ? entrada.prolaboreAtualPorSocio.map(naoNegativo)
    : [0];
  const simuladosPorSocio = distribuirProLabore(atuais, entrada.prolaboreSimuladoTotal);

  const hoje = montarCenario(atuais, folhaFunc, rbt12, faturamentoMes);
  const simulado = montarCenario(simuladosPorSocio, folhaFunc, rbt12, faturamentoMes);

  const folhaMensalHoje = hoje.prolaboreMensal + folhaFunc;
  const folhaMensalNova = simulado.prolaboreMensal + folhaFunc;

  // O novo pro-labore e pago desde o mes 1; o Fator R do mes k enxerga
  // (k - 1) meses com o valor novo e (13 - k) com o antigo.
  const transicao: MesTransicao[] = [];
  for (let mes = 1; mes <= 12; mes++) {
    const folha12 = folhaMensalHoje * (13 - mes) + folhaMensalNova * (mes - 1);
    const fr = fatorR(folha12, rbt12);
    const anexo = anexoPeloFatorR(fr);
    const das = anexo === "III" ? simulado.dasAnexoIII : simulado.dasAnexoV;
    const cargaMensal = das + simulado.inssSocios + simulado.irrfSocios;
    transicao.push({ mes, folha12, fatorR: fr, anexo, das, cargaMensal, economia: hoje.cargaMensal - cargaMensal });
  }

  const primeiro = transicao.find((m) => m.anexo === "III");
  const mesQueAtinge28 = primeiro
    ? primeiro.mes
    : simulado.anexo === "III"
    ? 13
    : null;

  const limite = parametros.fatorRLimite;
  // Arredonda para cima no centavo: o valor exato pode cair em 27,9999...% por
  // ponto flutuante e deixar a empresa no Anexo V por um triz.
  // A folga de 1e-6 centavo absorve o ruido da multiplicacao (84.000,000...01)
  // sem subir um centavo inteiro por nada.
  const centavos = ((limite * rbt12) / 12 - folhaFunc) * 100;
  const prolaboreMinimo28 = Math.max(0, Math.ceil(centavos - 1e-6) / 100);

  return {
    hoje,
    simulado,
    transicao,
    mesQueAtinge28,
    economia12Meses: transicao.reduce((a, m) => a + m.economia, 0),
    economiaMensalEstabilizada: hoje.cargaMensal - simulado.cargaMensal,
    prolaboreMinimo28,
    limiteFatorR: limite,
  };
}
