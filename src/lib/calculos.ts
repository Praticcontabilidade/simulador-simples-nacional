import tabelasJson from "../../tabelas-simples-nacional.json";
import { calcularIRRFMensal } from "./irrf";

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

/** Limites de receita do Simples Nacional */
export const SUBLIMITE_ICMS_ISS = 3_600_000;
export const LIMITE_SIMPLES = 4_800_000;

export interface AlertaLimite {
  nivel: "ok" | "atencao" | "sublimite" | "excedido";
  percentualLimite: number;
  mensagem: string;
}

export function verificarLimites(rbt12Considerado: number): AlertaLimite {
  const pct = rbt12Considerado / LIMITE_SIMPLES;
  if (rbt12Considerado > LIMITE_SIMPLES) {
    return {
      nivel: "excedido",
      percentualLimite: pct,
      mensagem:
        "RBT12 ultrapassou R$ 4,8 milhões — a empresa está sujeita à EXCLUSÃO do Simples Nacional.",
    };
  }
  if (rbt12Considerado > SUBLIMITE_ICMS_ISS) {
    return {
      nivel: "sublimite",
      percentualLimite: pct,
      mensagem:
        "RBT12 ultrapassou o sublimite de R$ 3,6 milhões — ICMS e ISS devem ser recolhidos FORA do DAS (apuração estadual/municipal).",
    };
  }
  if (pct >= 0.8) {
    return {
      nivel: "atencao",
      percentualLimite: pct,
      mensagem:
        "RBT12 acima de 80% do limite do Simples (R$ 4,8 milhões). Acompanhe o faturamento para evitar a exclusão.",
    };
  }
  return { nivel: "ok", percentualLimite: pct, mensagem: "" };
}

export interface ResultadoProLabore {
  inssDoSocio: number;
  /** IRRF retido do socio (tabela progressiva com a reducao da Lei 15.270/2025). */
  irrfDoSocio: number;
  cppPatronal: number;
  prolaboreLiquido: number;
}

export interface ResultadoProLaboreMulti {
  prolaboreTotal: number;
  inssPorSocio: number[];
  irrfPorSocio: number[];
  liquidoPorSocio: number[];
  inssTotal: number;
  irrfTotal: number;
  cppPatronal: number;
  liquidoTotal: number;
}

/** Pró-labore com múltiplos sócios: INSS calculado individualmente (piso/teto por sócio). */
export function calcularProLaboreSocios(
  socios: number[],
  pagaProLabore: boolean,
  anexo: Anexo
): ResultadoProLaboreMulti {
  if (!pagaProLabore) {
    const zeros = () => socios.map(() => 0);
    return {
      prolaboreTotal: 0,
      inssPorSocio: zeros(),
      irrfPorSocio: zeros(),
      liquidoPorSocio: zeros(),
      inssTotal: 0,
      irrfTotal: 0,
      cppPatronal: 0,
      liquidoTotal: 0,
    };
  }
  const inssPorSocio = socios.map((valor) => {
    if (valor <= 0) return 0;
    const base = Math.min(Math.max(valor, parametros.salarioMinimo), parametros.tetoINSS);
    return base * parametros.aliquotaINSSSocio;
  });
  // IRRF por socio: cada um tem sua propria faixa e sua propria reducao.
  const irrfPorSocio = socios.map((valor, i) =>
    valor > 0 ? calcularIRRFMensal(valor, inssPorSocio[i]).irrf : 0
  );
  const liquidoPorSocio = socios.map((valor, i) =>
    valor > 0 ? valor - inssPorSocio[i] - irrfPorSocio[i] : 0
  );
  const prolaboreTotal = socios.reduce((a, b) => a + (b > 0 ? b : 0), 0);
  const cpp = anexo === "IV" ? prolaboreTotal * parametros.cppPatronal : 0;
  return {
    prolaboreTotal,
    inssPorSocio,
    irrfPorSocio,
    liquidoPorSocio,
    inssTotal: inssPorSocio.reduce((a, b) => a + b, 0),
    irrfTotal: irrfPorSocio.reduce((a, b) => a + b, 0),
    cppPatronal: cpp,
    liquidoTotal: liquidoPorSocio.reduce((a, b) => a + b, 0),
  };
}

export function calcularProLabore(
  prolabore: number,
  pagaProLabore: boolean,
  anexo: Anexo
): ResultadoProLabore {
  if (!pagaProLabore || prolabore <= 0) {
    return { inssDoSocio: 0, irrfDoSocio: 0, cppPatronal: 0, prolaboreLiquido: 0 };
  }
  const base = Math.min(Math.max(prolabore, parametros.salarioMinimo), parametros.tetoINSS);
  const inssDoSocio = base * parametros.aliquotaINSSSocio;
  const irrfDoSocio = calcularIRRFMensal(prolabore, inssDoSocio).irrf;
  const cpp = anexo === "IV" ? prolabore * parametros.cppPatronal : 0;
  return {
    inssDoSocio,
    irrfDoSocio,
    cppPatronal: cpp,
    prolaboreLiquido: prolabore - inssDoSocio - irrfDoSocio,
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

/**
 * Crescimento médio mensal composto (CAGR) dos últimos `janela` meses da
 * série. Retorna fração (0.05 = 5% a.m.) ou null se não for calculável
 * (valores zerados nas pontas ou janela insuficiente).
 */
export function calcularCrescimentoMedioMensal(
  valores: number[],
  janela: number
): number | null {
  if (janela < 2 || valores.length < janela) return null;
  const recorte = valores.slice(-janela);
  const primeiro = recorte[0];
  const ultimo = recorte[recorte.length - 1];
  if (primeiro <= 0 || ultimo <= 0) return null;
  return Math.pow(ultimo / primeiro, 1 / (janela - 1)) - 1;
}

export interface MesProjetado {
  competencia: string;
  faturamento: number;
  rbt12: number;
  faixa: number;
  aliquotaEfetiva: number;
  das: number;
  passouSublimite: boolean;
  passouLimite: boolean;
  mudouFaixa: boolean;
}

/**
 * Projeta os próximos 12 meses a partir do mês de referência, aplicando um
 * crescimento percentual mensal sobre o faturamento do mês, e recalculando o
 * RBT12 móvel, a faixa e o DAS de cada mês projetado.
 */
export function projetarAnual(
  faturamento12Meses: number[],
  faturamentoMes: number,
  crescimentoPctMensal: number,
  anexo: Anexo,
  mesReferencia: string
): MesProjetado[] {
  const g = crescimentoPctMensal / 100;
  // Série: 12 meses históricos + mês de referência + projeções
  const serie = [...faturamento12Meses, faturamentoMes];
  const [anoRef, mesRef] = mesReferencia
    ? mesReferencia.split("-").map(Number)
    : [new Date().getFullYear(), new Date().getMonth() + 1];

  const resultado: MesProjetado[] = [];
  let faixaAnterior = 0;

  for (let i = 1; i <= 12; i++) {
    const fatProjetado = faturamentoMes * Math.pow(1 + g, i);
    // RBT12 do mês projetado = soma dos 12 meses imediatamente anteriores
    const rbt12 = serie.slice(-12).reduce((a, b) => a + b, 0);
    const faixa = identificarFaixa(rbt12, anexo);
    const aliquota = faixa ? calcularAliquotaEfetiva(rbt12, faixa) : 0;
    const d = new Date(anoRef, mesRef - 1 + i, 1);
    const competencia = `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

    resultado.push({
      competencia,
      faturamento: fatProjetado,
      rbt12,
      faixa: faixa?.faixa ?? 0,
      aliquotaEfetiva: aliquota,
      das: aliquota * fatProjetado,
      passouSublimite: rbt12 > SUBLIMITE_ICMS_ISS,
      passouLimite: rbt12 > LIMITE_SIMPLES,
      mudouFaixa: faixaAnterior > 0 && (faixa?.faixa ?? 0) !== faixaAnterior,
    });
    faixaAnterior = faixa?.faixa ?? 0;
    serie.push(fatProjetado);
  }
  return resultado;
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
  inssPorSocio: number[];
  /** IRRF retido dos socios: retencao, nao entra no custo da empresa. */
  irrfDoSocio: number;
  irrfPorSocio: number[];
  liquidoPorSocio: number[];
  prolaboreTotal: number;
  cppPatronalProLabore: number;
  prolaboreLiquido: number;
  alertaLimite: AlertaLimite;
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
  socios: number[];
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

  const resProLabore = calcularProLaboreSocios(inputs.socios, inputs.pagaProLabore, inputs.anexo);

  const folhaProLabore12Considerada = inputs.fatorRAuto
    ? calcularBaseFatorRAuto(
        resProLabore.prolaboreTotal,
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
    inssDoSocio: resProLabore.inssTotal,
    inssPorSocio: resProLabore.inssPorSocio,
    irrfDoSocio: resProLabore.irrfTotal,
    irrfPorSocio: resProLabore.irrfPorSocio,
    liquidoPorSocio: resProLabore.liquidoPorSocio,
    prolaboreTotal: resProLabore.prolaboreTotal,
    cppPatronalProLabore: resProLabore.cppPatronal,
    prolaboreLiquido: resProLabore.liquidoTotal,
    alertaLimite: verificarLimites(rbt12Considerado),
    fgts: resFuncionarios.fgts,
    cppPatronalFolha: resFuncionarios.cppPatronal,
    ratOutrasEntidades: resFuncionarios.ratOutrasEntidades,
    totalEncargosFunc: resFuncionarios.totalEncargos,
    totalTributosEncargos,
    cargaTributariaEfetiva,
  };
}
