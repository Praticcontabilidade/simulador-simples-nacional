import parametrosJson from "../../parametros-lucro-presumido.json";
import { calcularIRRFMensal } from "./irrf";

export type AtividadeLP =
  | "comercioIndustria"
  | "servicosGeral"
  | "transportePassageiros"
  | "transporteCargas"
  | "revendaCombustiveis"
  | "servicosHospitalares";

export interface AtividadeInfo {
  label: string;
  presuncaoIRPJ: number;
  presuncaoCSLL: number;
}

export interface ParametrosLP {
  atividades: Record<AtividadeLP, AtividadeInfo>;
  irpj: { aliquota: number; adicional: number; limiteMensalAdicional: number };
  csll: { aliquota: number };
  pisCumulativo: number;
  cofinsCumulativo: number;
  encargosFolhaEProlabore: {
    cppPatronal: number;
    rat: number;
    outrasEntidades: number;
    fgts: number;
  };
}

export const parametrosLP = parametrosJson as unknown as ParametrosLP;

/** Atividades que incidem ICMS (venda de mercadorias/transporte) */
export const ATIVIDADES_ICMS: AtividadeLP[] = [
  "comercioIndustria",
  "revendaCombustiveis",
  "transporteCargas",
];

/** Atividades que incidem ISS (prestação de serviços) */
export const ATIVIDADES_ISS: AtividadeLP[] = [
  "servicosGeral",
  "transportePassageiros",
  "servicosHospitalares",
];

export function atividadeIncideICMS(atividade: AtividadeLP): boolean {
  return ATIVIDADES_ICMS.includes(atividade);
}

export function atividadeIncideISS(atividade: AtividadeLP): boolean {
  return ATIVIDADES_ISS.includes(atividade);
}

export interface ResultadoIRPJ {
  irpjSemAdicional: number;
  irpjAdicional: number;
  irpj: number;
}

/**
 * IRPJ de 15% sobre a base informada, mais adicional de 10% sobre a parcela que
 * exceder o limite mensal (R$ 20.000). Compartilhado por Lucro Presumido (base
 * de presuncao) e Lucro Real (lucro apurado no mes).
 */
export function calcularIRPJComAdicional(base: number): ResultadoIRPJ {
  const { irpj } = parametrosLP;
  const irpjSemAdicional = base * irpj.aliquota;
  const irpjAdicional = Math.max(0, base - irpj.limiteMensalAdicional) * irpj.adicional;
  return { irpjSemAdicional, irpjAdicional, irpj: irpjSemAdicional + irpjAdicional };
}

export interface ResultadoImpostosLP {
  basePresuncaoIRPJ: number;
  basePresuncaoCSLL: number;
  irpjSemAdicional: number;
  irpjAdicional: number;
  irpj: number;
  csll: number;
  pis: number;
  cofins: number;
  icms: number;
  iss: number;
  totalImpostos: number;
}

export function calcularImpostosLP(
  faturamentoMes: number,
  atividade: AtividadeLP,
  aliquotaICMSPct: number,
  aliquotaISSPct: number
): ResultadoImpostosLP {
  const { atividades, csll, pisCumulativo, cofinsCumulativo } = parametrosLP;
  const atv = atividades[atividade];

  const basePresuncaoIRPJ = faturamentoMes * atv.presuncaoIRPJ;
  const basePresuncaoCSLL = faturamentoMes * atv.presuncaoCSLL;

  const { irpjSemAdicional, irpjAdicional, irpj: irpjTotal } =
    calcularIRPJComAdicional(basePresuncaoIRPJ);

  const csllTotal = basePresuncaoCSLL * csll.aliquota;
  const pisTotal = faturamentoMes * pisCumulativo;
  const cofinsTotal = faturamentoMes * cofinsCumulativo;

  const icmsTotal = atividadeIncideICMS(atividade)
    ? faturamentoMes * (aliquotaICMSPct / 100)
    : 0;

  const issTotal = atividadeIncideISS(atividade)
    ? faturamentoMes * (aliquotaISSPct / 100)
    : 0;

  const totalImpostos = irpjTotal + csllTotal + pisTotal + cofinsTotal + icmsTotal + issTotal;

  return {
    basePresuncaoIRPJ,
    basePresuncaoCSLL,
    irpjSemAdicional,
    irpjAdicional,
    irpj: irpjTotal,
    csll: csllTotal,
    pis: pisTotal,
    cofins: cofinsTotal,
    icms: icmsTotal,
    iss: issTotal,
    totalImpostos,
  };
}

export interface ResultadoProLaboreLP {
  inssDoSocio: number;
  /** IRRF retido do socio — o mesmo em qualquer regime da empresa. */
  irrfDoSocio: number;
  cppPatronal: number;
  prolaboreLiquido: number;
}

/** Pró-labore LP com múltiplos sócios: INSS individual, CPP 20% sempre sobre o total. */
export function calcularProLaboreSociosLP(
  socios: number[],
  pagaProLabore: boolean,
  salarioMinimo: number,
  tetoINSS: number
): ResultadoProLaboreLP {
  if (!pagaProLabore) {
    return { inssDoSocio: 0, irrfDoSocio: 0, cppPatronal: 0, prolaboreLiquido: 0 };
  }
  const { cppPatronal } = parametrosLP.encargosFolhaEProlabore;
  let inssTotal = 0;
  let irrfTotal = 0;
  let liquidoTotal = 0;
  let total = 0;
  for (const valor of socios) {
    if (valor <= 0) continue;
    const base = Math.min(Math.max(valor, salarioMinimo), tetoINSS);
    const inss = base * 0.11;
    const irrf = calcularIRRFMensal(valor, inss).irrf;
    inssTotal += inss;
    irrfTotal += irrf;
    liquidoTotal += valor - inss - irrf;
    total += valor;
  }
  return {
    inssDoSocio: inssTotal,
    irrfDoSocio: irrfTotal,
    cppPatronal: total * cppPatronal, // sempre no Lucro Presumido
    prolaboreLiquido: liquidoTotal,
  };
}

export function calcularProLaboreLP(
  prolabore: number,
  pagaProLabore: boolean,
  salarioMinimo: number,
  tetoINSS: number
): ResultadoProLaboreLP {
  if (!pagaProLabore || prolabore <= 0) {
    return { inssDoSocio: 0, irrfDoSocio: 0, cppPatronal: 0, prolaboreLiquido: 0 };
  }
  const { cppPatronal } = parametrosLP.encargosFolhaEProlabore;
  const base = Math.min(Math.max(prolabore, salarioMinimo), tetoINSS);
  const inssDoSocio = base * 0.11;
  const irrfDoSocio = calcularIRRFMensal(prolabore, inssDoSocio).irrf;
  const cpp = prolabore * cppPatronal; // sempre no Lucro Presumido
  return {
    inssDoSocio,
    irrfDoSocio,
    cppPatronal: cpp,
    prolaboreLiquido: prolabore - inssDoSocio - irrfDoSocio,
  };
}

export interface ResultadoFuncionariosLP {
  fgts: number;
  cppPatronal: number;
  ratOutrasEntidades: number;
  totalEncargos: number;
}

export function calcularFuncionariosLP(
  folha: number,
  temFuncionarios: boolean
): ResultadoFuncionariosLP {
  if (!temFuncionarios || folha <= 0) {
    return { fgts: 0, cppPatronal: 0, ratOutrasEntidades: 0, totalEncargos: 0 };
  }
  const { fgts, cppPatronal, rat, outrasEntidades } = parametrosLP.encargosFolhaEProlabore;
  const fgtsVal = folha * fgts;
  const cpp = folha * cppPatronal; // sempre no Lucro Presumido
  const ratOut = folha * (rat + outrasEntidades); // sempre no Lucro Presumido
  return {
    fgts: fgtsVal,
    cppPatronal: cpp,
    ratOutrasEntidades: ratOut,
    totalEncargos: fgtsVal + cpp + ratOut,
  };
}

export interface ResultadoLucroPresumido {
  impostos: ResultadoImpostosLP;
  inssDoSocio: number;
  irrfDoSocio: number;
  cppPatronalProLabore: number;
  prolaboreLiquido: number;
  fgts: number;
  cppPatronalFolha: number;
  ratOutrasEntidades: number;
  totalEncargosFunc: number;
  totalTributosEncargos: number;
  cargaTributariaEfetiva: number;
}

export interface InputsLP {
  faturamentoMes: number;
  atividade: AtividadeLP;
  aliquotaICMSPct: number;
  aliquotaISSPct: number;
  pagaProLabore: boolean;
  socios: number[];
  temFuncionarios: boolean;
  folhaPagamento: number;
  salarioMinimo: number;
  tetoINSS: number;
}

export function calcularLucroPresumido(inputs: InputsLP): ResultadoLucroPresumido {
  const impostos = calcularImpostosLP(
    inputs.faturamentoMes,
    inputs.atividade,
    inputs.aliquotaICMSPct,
    inputs.aliquotaISSPct
  );

  const resProLabore = calcularProLaboreSociosLP(
    inputs.socios,
    inputs.pagaProLabore,
    inputs.salarioMinimo,
    inputs.tetoINSS
  );

  const resFuncionarios = calcularFuncionariosLP(inputs.folhaPagamento, inputs.temFuncionarios);

  const totalTributosEncargos =
    impostos.totalImpostos + resProLabore.cppPatronal + resFuncionarios.totalEncargos;

  const cargaTributariaEfetiva =
    inputs.faturamentoMes > 0 ? totalTributosEncargos / inputs.faturamentoMes : 0;

  return {
    impostos,
    inssDoSocio: resProLabore.inssDoSocio,
    irrfDoSocio: resProLabore.irrfDoSocio,
    cppPatronalProLabore: resProLabore.cppPatronal,
    prolaboreLiquido: resProLabore.prolaboreLiquido,
    fgts: resFuncionarios.fgts,
    cppPatronalFolha: resFuncionarios.cppPatronal,
    ratOutrasEntidades: resFuncionarios.ratOutrasEntidades,
    totalEncargosFunc: resFuncionarios.totalEncargos,
    totalTributosEncargos,
    cargaTributariaEfetiva,
  };
}
