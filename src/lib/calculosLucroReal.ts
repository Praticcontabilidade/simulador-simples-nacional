import parametrosJson from "../../parametros-lucro-real.json";
import { calcularIRPJComAdicional, parametrosLP } from "./calculosLucroPresumido";

export interface ParametrosLR {
  pisNaoCumulativo: number;
  cofinsNaoCumulativo: number;
}

export const parametrosLR = parametrosJson as unknown as ParametrosLR;

export interface ResultadoImpostosLR {
  /** Receita do mes menos despesas dedutiveis, com piso em zero (prejuizo fiscal). */
  lucroReal: number;
  prejuizoFiscal: number;
  irpjSemAdicional: number;
  irpjAdicional: number;
  irpj: number;
  csll: number;
  pisDebito: number;
  pisCredito: number;
  pis: number;
  cofinsDebito: number;
  cofinsCredito: number;
  cofins: number;
  icms: number;
  iss: number;
  totalImpostos: number;
}

/**
 * Tributos do mes no Lucro Real.
 *
 * IRPJ/CSLL incidem sobre o lucro apurado (receita - despesas dedutiveis), e nao
 * sobre presuncao. PIS/COFINS sao nao cumulativos, com credito simplificado
 * calculado com as mesmas aliquotas sobre as despesas dedutiveis informadas.
 */
export function calcularImpostosLR(
  faturamentoMes: number,
  despesasDedutiveis: number,
  incideICMS: boolean,
  aliquotaICMSPct: number,
  incideISS: boolean,
  aliquotaISSPct: number
): ResultadoImpostosLR {
  const { csll } = parametrosLP;
  const { pisNaoCumulativo, cofinsNaoCumulativo } = parametrosLR;

  const resultadoDoMes = faturamentoMes - despesasDedutiveis;
  const lucroReal = Math.max(0, resultadoDoMes);
  const prejuizoFiscal = Math.max(0, -resultadoDoMes);

  const { irpjSemAdicional, irpjAdicional, irpj } = calcularIRPJComAdicional(lucroReal);
  const csllTotal = lucroReal * csll.aliquota;

  // Saldo credor de PIS/COFINS nao gera restituicao no mes: piso em zero.
  const pisDebito = faturamentoMes * pisNaoCumulativo;
  const pisCredito = despesasDedutiveis * pisNaoCumulativo;
  const pisTotal = Math.max(0, pisDebito - pisCredito);

  const cofinsDebito = faturamentoMes * cofinsNaoCumulativo;
  const cofinsCredito = despesasDedutiveis * cofinsNaoCumulativo;
  const cofinsTotal = Math.max(0, cofinsDebito - cofinsCredito);

  // ICMS e ISS seguem o mesmo tratamento simplificado do Lucro Presumido:
  // percentual informado sobre o faturamento bruto, sem credito de entradas.
  const icmsTotal = incideICMS ? faturamentoMes * (aliquotaICMSPct / 100) : 0;
  const issTotal = incideISS ? faturamentoMes * (aliquotaISSPct / 100) : 0;

  const totalImpostos = irpj + csllTotal + pisTotal + cofinsTotal + icmsTotal + issTotal;

  return {
    lucroReal,
    prejuizoFiscal,
    irpjSemAdicional,
    irpjAdicional,
    irpj,
    csll: csllTotal,
    pisDebito,
    pisCredito,
    pis: pisTotal,
    cofinsDebito,
    cofinsCredito,
    cofins: cofinsTotal,
    icms: icmsTotal,
    iss: issTotal,
    totalImpostos,
  };
}

export interface ResultadoLucroReal {
  impostos: ResultadoImpostosLR;
  cppPatronalProLabore: number;
  prolaboreLiquido: number;
  fgts: number;
  cppPatronalFolha: number;
  ratOutrasEntidades: number;
  totalEncargosFunc: number;
  totalTributosEncargos: number;
  cargaTributariaEfetiva: number;
}

export interface InputsLR {
  faturamentoMes: number;
  despesasDedutiveis: number;
  incideICMS: boolean;
  aliquotaICMSPct: number;
  incideISS: boolean;
  aliquotaISSPct: number;
  /**
   * Encargos de folha e pro-labore ja apurados nos blocos 6 e 7 (identicos aos do
   * Lucro Presumido: CPP patronal, RAT, Outras Entidades e FGTS incidem sempre
   * fora do Simples). Sao repassados prontos para nao recalcular a folha aqui.
   */
  cppPatronalProLabore: number;
  prolaboreLiquido: number;
  fgts: number;
  cppPatronalFolha: number;
  ratOutrasEntidades: number;
  totalEncargosFunc: number;
}

export function calcularLucroReal(inputs: InputsLR): ResultadoLucroReal {
  const impostos = calcularImpostosLR(
    inputs.faturamentoMes,
    inputs.despesasDedutiveis,
    inputs.incideICMS,
    inputs.aliquotaICMSPct,
    inputs.incideISS,
    inputs.aliquotaISSPct
  );

  const totalTributosEncargos =
    impostos.totalImpostos + inputs.cppPatronalProLabore + inputs.totalEncargosFunc;

  const cargaTributariaEfetiva =
    inputs.faturamentoMes > 0 ? totalTributosEncargos / inputs.faturamentoMes : 0;

  return {
    impostos,
    cppPatronalProLabore: inputs.cppPatronalProLabore,
    prolaboreLiquido: inputs.prolaboreLiquido,
    fgts: inputs.fgts,
    cppPatronalFolha: inputs.cppPatronalFolha,
    ratOutrasEntidades: inputs.ratOutrasEntidades,
    totalEncargosFunc: inputs.totalEncargosFunc,
    totalTributosEncargos,
    cargaTributariaEfetiva,
  };
}
