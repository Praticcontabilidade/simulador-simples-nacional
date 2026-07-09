import tabelasJson from "../../tabelas-simples-nacional.json";

export type Anexo = "I" | "II" | "III" | "IV" | "V";

export interface FaixaTabela {
  faixa: number;
  de: number;
  ate: number;
  aliquotaNominal: number;
  parcelaDeduzir: number;
  irpj: number;
  csll: number;
  cofins: number;
  pis: number;
  cpp: number;
  icms: number;
  iss: number;
  ipi: number;
}

export interface Parametros {
  salarioMinimo: number;
  tetoINSS: number;
  aliquotaINSSSocio: number;
  cppPatronal: number;
  rat: number;
  outrasEntidades: number;
  fgts: number;
  fatorRLimite: number;
  inssProgressivo: { de: number; ate: number; aliquota: number; parcelaDeduzir: number }[];
}

const tabelas = tabelasJson as unknown as Record<string, FaixaTabela[]> & { parametros: Parametros };
export const parametros: Parametros = tabelas.parametros;

export function getTabelaAnexo(anexo: Anexo): FaixaTabela[] {
  return tabelas[anexo] as FaixaTabela[];
}

export function calcularMesesAtividade(dataInicio: string, mesReferencia: string): number {
  if (!dataInicio || !mesReferencia) return 12;
  const [anoInicio, mesInicio] = dataInicio.split("-").map(Number);
  const [anoRef, mesRef] = mesReferencia.split("-").map(Number);
  const meses = (anoRef - anoInicio) * 12 + (mesRef - mesInicio) + 1;
  return Math.min(Math.max(meses, 1), 12);
}

export function calcularRBT12Proporcional(rbt12: number, mesesAtividade: number): number {
  if (mesesAtividade >= 12) return rbt12;
  if (mesesAtividade <= 0) return 0;
  return (rbt12 / mesesAtividade) * 12;
}

export function calcularRBT12Considerado(rbt12: number, mesesAtividade: number): number {
  return calcularRBT12Proporcional(rbt12, mesesAtividade);
}

export function identificarFaixa(rbt12Considerado: number, anexo: Anexo): FaixaTabela | null {
  const tabela = getTabelaAnexo(anexo);
  if (rbt12Considerado <= 0) return tabela[0];
  const faixa = tabela.find((f) => rbt12Considerado >= f.de && rbt12Considerado <= f.ate);
  return faixa ?? tabela[tabela.length - 1];
}

export function calcularAliquotaEfetiva(rbt12Considerado: number, faixa: FaixaTabela): number {
  if (rbt12Considerado <= 0) return 0;
  return (rbt12Considerado * faixa.aliquotaNominal - faixa.parcelaDeduzir) / rbt12Considerado;
}

export function calcularDASBruto(aliquotaEfetiva: number, faturamentoMes: number): number {
  return aliquotaEfetiva * faturamentoMes;
}

export interface ReparticaoTributos {
  irpj: number;
  csll: number;
  cofins: number;
  pis: number;
  cpp: number;
  icms: number;
  iss: number;
  ipi: number;
  total: number;
}

export function calcularReparticao(dasBruto: number, faixa: FaixaTabela): ReparticaoTributos {
  const irpj = dasBruto * faixa.irpj;
  const csll = dasBruto * faixa.csll;
  const cofins = dasBruto * faixa.cofins;
  const pis = dasBruto * faixa.pis;
  const cpp = dasBruto * faixa.cpp;
  const icms = dasBruto * faixa.icms;
  const iss = dasBruto * faixa.iss;
  const ipi = dasBruto * faixa.ipi;
  return { irpj, csll, cofins, pis, cpp, icms, iss, ipi, total: irpj + csll + cofins + pis + cpp + icms + iss + ipi };
}

export function calcularDASAjustado(
  dasBruto: number,
  reparticao: ReparticaoTributos,
  retencaoPisCofins: boolean,
  substituicaoIcmsIss: boolean
): { dasAjustado: number; deducaoPisCofins: number; deducaoIcmsIss: number } {
  const deducaoPisCofins = retencaoPisCofins ? reparticao.cofins + reparticao.pis : 0;
  const deducaoIcmsIss = substituicaoIcmsIss ? reparticao.icms + reparticao.iss : 0;
  return {
    dasAjustado: Math.max(0, dasBruto - deducaoPisCofins - deducaoIcmsIss),
    deducaoPisCofins,
    deducaoIcmsIss,
  };
}

export interface ResultadoProLabore {
  inssDoSocio: number;
  cppPatronal: number;
  prolaboreLiquido: number;
}

export function calcularProLabore(
  prolabore: number,
  pagaProLabore: boolean,
  anexo: Anexo
): ResultadoProLabore {
  if (!pagaProLabore || prolabore <= 0) {
    return { inssDoSocio: 0, cppPatronal: 0, prolaboreLiquido: 0 };
  }
  const base = Math.min(Math.max(prolabore, parametros.salarioMinimo), parametros.tetoINSS);
  const inssDoSocio = base * parametros.aliquotaINSSSocio;
  const cpp = anexo === "IV" ? prolabore * parametros.cppPatronal : 0;
  return {
    inssDoSocio,
    cppPatronal: cpp,
    prolaboreLiquido: prolabore - inssDoSocio,
  };
}

export interface ResultadoFuncionarios {
  fgts: number;
  cppPatronal: number;
  ratOutrasEntidades: number;
  totalEncargos: number;
}

export function calcularFuncionarios(
  folha: number,
  temFuncionarios: boolean,
  anexo: Anexo
): ResultadoFuncionarios {
  if (!temFuncionarios || folha <= 0) {
    return { fgts: 0, cppPatronal: 0, ratOutrasEntidades: 0, totalEncargos: 0 };
  }
  const fgts = folha * parametros.fgts;
  const cpp = anexo === "IV" ? folha * parametros.cppPatronal : 0;
  const rat = anexo === "IV" ? folha * (parametros.rat + parametros.outrasEntidades) : 0;
  return {
    fgts,
    cppPatronal: cpp,
    ratOutrasEntidades: rat,
    totalEncargos: fgts + cpp + rat,
  };
}

/**
 * Base do Fator R calculada automaticamente a partir dos valores mensais:
 * (pró-labore mensal + folha mensal) × meses em atividade (máx. 12).
 */
export function calcularBaseFatorRAuto(
  prolabore: number,
  pagaProLabore: boolean,
  folhaPagamento: number,
  temFuncionarios: boolean,
  mesesAtividade: number
): number {
  const mensal =
    (pagaProLabore ? prolabore : 0) + (temFuncionarios ? folhaPagamento : 0);
  return mensal * Math.min(Math.max(mesesAtividade, 0), 12);
}

/**
 * Estimativa do INSS retido dos funcionários (tabela progressiva),
 * usando o salário médio (folha / quantidade). Valor informativo —
 * é descontado dos salários, não é custo adicional da empresa.
 */
export function calcularINSSFuncionarios(
  folha: number,
  qtdFuncionarios: number,
  temFuncionarios: boolean
): number {
  if (!temFuncionarios || folha <= 0 || qtdFuncionarios <= 0) return 0;
  const tabela = parametros.inssProgressivo;
  const salarioMedio = folha / qtdFuncionarios;
  const base = Math.min(salarioMedio, parametros.tetoINSS);
  const faixa =
    tabela.find((f) => base >= f.de && base <= f.ate) ?? tabela[tabela.length - 1];
  const inssPorFuncionario = Math.max(0, base * faixa.aliquota - faixa.parcelaDeduzir);
  return inssPorFuncionario * qtdFuncionarios;
}

export function calcularFatorR(
  folhaProLabore12: number,
  rbt12Considerado: number
): { fatorR: number; enquadramento: string } {
  if (rbt12Considerado <= 0) return { fatorR: 0, enquadramento: "Anexo V (Fator R < 28%)" };
  const fatorR = folhaProLabore12 / rbt12Considerado;
  const enquadramento =
    fatorR >= parametros.fatorRLimite
      ? "Anexo III (Fator R ≥ 28%)"
      : "Anexo V (Fator R < 28%)";
  return { fatorR, enquadramento };
}

export interface ResultadoCalculo {
  mesesAtividade: number;
  rbt12: number;
  rbt12Proporcional: number;
  rbt12Considerado: number;
  faturamentoMedioMensal: number;
  faixaEnquadrada: FaixaTabela | null;
  aliquotaEfetiva: number;
  dasBruto: number;
  reparticao: ReparticaoTributos;
  deducaoPisCofins: number;
  deducaoIcmsIss: number;
  dasAjustado: number;
  fatorR: number;
  enquadramentoFatorR: string;
  folhaProLabore12Considerada: number;
  inssFolhaFuncionarios: number;
  inssDoSocio: number;
  cppPatronalProLabore: number;
  prolaboreLiquido: number;
  fgts: number;
  cppPatronalFolha: number;
  ratOutrasEntidades: number;
  totalEncargosFunc: number;
  totalTributosEncargos: number;
  cargaTributariaEfetiva: number;
}

export interface InputsCalculo {
  anexo: Anexo;
  dataInicio: string;
  mesReferencia: string;
  faturamento12Meses: number[];
  faturamentoMes: number;
  retencaoPisCofins: boolean;
  substituicaoIcmsIss: boolean;
  pagaProLabore: boolean;
  prolabore: number;
  temFuncionarios: boolean;
  qtdFuncionarios: number;
  folhaPagamento: number;
  folhaProLabore12: number;
  fatorRAuto: boolean;
}

export function calcularTudo(inputs: InputsCalculo): ResultadoCalculo {
  const mesesAtividade = calcularMesesAtividade(inputs.dataInicio, inputs.mesReferencia);
  const rbt12 = inputs.faturamento12Meses.reduce((a, b) => a + b, 0);
  const rbt12Proporcional = calcularRBT12Proporcional(rbt12, mesesAtividade);
  const rbt12Considerado = rbt12Proporcional;
  const faturamentoMedioMensal = mesesAtividade > 0 ? rbt12Considerado / mesesAtividade : 0;

  const faixaEnquadrada = identificarFaixa(rbt12Considerado, inputs.anexo);
  const aliquotaEfetiva = faixaEnquadrada
    ? calcularAliquotaEfetiva(rbt12Considerado, faixaEnquadrada)
    : 0;
  const dasBruto = calcularDASBruto(aliquotaEfetiva, inputs.faturamentoMes);
  const reparticao = faixaEnquadrada
    ? calcularReparticao(dasBruto, faixaEnquadrada)
    : { irpj: 0, csll: 0, cofins: 0, pis: 0, cpp: 0, icms: 0, iss: 0, ipi: 0, total: 0 };

  const { dasAjustado, deducaoPisCofins, deducaoIcmsIss } = calcularDASAjustado(
    dasBruto,
    reparticao,
    inputs.retencaoPisCofins,
    inputs.substituicaoIcmsIss
  );

  const folhaProLabore12Considerada = inputs.fatorRAuto
    ? calcularBaseFatorRAuto(
        inputs.prolabore,
        inputs.pagaProLabore,
        inputs.folhaPagamento,
        inputs.temFuncionarios,
        mesesAtividade
      )
    : inputs.folhaProLabore12;

  const { fatorR, enquadramento: enquadramentoFatorR } = calcularFatorR(
    folhaProLabore12Considerada,
    rbt12Considerado
  );

  const inssFolhaFuncionarios = calcularINSSFuncionarios(
    inputs.folhaPagamento,
    inputs.qtdFuncionarios,
    inputs.temFuncionarios
  );

  const resProLabore = calcularProLabore(inputs.prolabore, inputs.pagaProLabore, inputs.anexo);
  const resFuncionarios = calcularFuncionarios(
    inputs.folhaPagamento,
    inputs.temFuncionarios,
    inputs.anexo
  );

  const totalTributosEncargos =
    dasAjustado +
    resProLabore.cppPatronal +
    resFuncionarios.totalEncargos;

  const cargaTributariaEfetiva =
    inputs.faturamentoMes > 0 ? totalTributosEncargos / inputs.faturamentoMes : 0;

  return {
    mesesAtividade,
    rbt12,
    rbt12Proporcional,
    rbt12Considerado,
    faturamentoMedioMensal,
    faixaEnquadrada,
    aliquotaEfetiva,
    dasBruto,
    reparticao,
    deducaoPisCofins,
    deducaoIcmsIss,
    dasAjustado,
    fatorR,
    enquadramentoFatorR,
    folhaProLabore12Considerada,
    inssFolhaFuncionarios,
    inssDoSocio: resProLabore.inssDoSocio,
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
