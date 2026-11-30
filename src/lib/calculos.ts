import tabelasJson from "../../tabelas-simples-nacional.json";
import { calcularIRRFMensal } from "./irrf";
import {
  apurarDAS,
  avaliarLimites,
  fatorR as fatorROficial,
  SUBLIMITE_PADRAO,
  tributosPorFora,
  type ApuracaoDAS,
  type PorTributo,
  type SituacaoLimites,
  type TributosPorFora,
} from "./calculosOficiais";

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
  return Math.min(Math.max(calcularMesesAtividadeReal(dataInicio, mesReferencia), 1), 12);
}

/**
 * Meses de atividade SEM o teto de 12, contando o próprio período de apuração.
 * É preciso distinguir o 12º mês de atividade do 13º em diante: até o 12º vale a
 * média dos meses anteriores × 12 (art. 22, § 3º) e, a partir do 13º, a soma dos
 * 12 meses anteriores (art. 22, § 1º). `calcularMesesAtividade` trava em 12 e não
 * serve para essa decisão.
 *
 * Sem data de início informada, assume empresa já estabelecida.
 */
export function calcularMesesAtividadeReal(dataInicio: string, mesReferencia: string): number {
  if (!dataInicio || !mesReferencia) return 999;
  const [anoInicio, mesInicio] = dataInicio.split("-").map(Number);
  const [anoRef, mesRef] = mesReferencia.split("-").map(Number);
  if (![anoInicio, mesInicio, anoRef, mesRef].every(Number.isFinite)) return 999;
  return (anoRef - anoInicio) * 12 + (mesRef - mesInicio) + 1;
}

export function calcularRBT12Proporcional(rbt12: number, mesesAtividade: number): number {
  if (mesesAtividade >= 12) return rbt12;
  if (mesesAtividade <= 0) return 0;
  return (rbt12 / mesesAtividade) * 12;
}

export function calcularRBT12Considerado(rbt12: number, mesesAtividade: number): number {
  return calcularRBT12Proporcional(rbt12, mesesAtividade);
}

/**
 * RBT12 conforme o art. 22 da Resolução CGSN nº 140/2018:
 *  - 13º mês de atividade em diante (§ 1º): soma dos 12 meses anteriores ao PA;
 *  - 1º mês de atividade (§ 2º): receita do próprio mês × 12;
 *  - do 2º ao 12º mês (§ 3º): média aritmética das receitas dos meses ANTERIORES × 12.
 *
 * A versão anterior dividia a soma pelo número de meses de atividade incluindo o
 * próprio PA, o que subestimava a RBT12 (e, portanto, a faixa e a alíquota) de
 * empresas em início de atividade.
 */
export function calcularRBT12Oficial(
  faturamento12Meses: number[],
  faturamentoMes: number,
  mesesAtividade: number
): number {
  const soma12 = faturamento12Meses.reduce((a, b) => a + b, 0);
  if (mesesAtividade >= 13) return soma12;
  if (mesesAtividade <= 1) return faturamentoMes * 12;
  const mesesAnteriores = mesesAtividade - 1;
  const recorte = faturamento12Meses.slice(-mesesAnteriores);
  const somaAnteriores = recorte.reduce((a, b) => a + b, 0);
  return (somaAnteriores / mesesAnteriores) * 12;
}

/**
 * Monta a série de competências (AAAA-MM → valor) a partir dos 12 meses
 * anteriores ao PA mais o próprio PA. Índice 0 do array = PA − 12 meses.
 */
export function montarSerieMensal(
  faturamento12Meses: number[],
  faturamentoMes: number,
  mesReferencia: string
): { competencia: string; valor: number }[] {
  if (!mesReferencia) return [];
  const [anoRef, mesRef] = mesReferencia.split("-").map(Number);
  const serie: { competencia: string; valor: number }[] = [];
  for (let i = 0; i < faturamento12Meses.length; i++) {
    const d = new Date(anoRef, mesRef - 1 - faturamento12Meses.length + i, 1);
    serie.push({
      competencia: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      valor: faturamento12Meses[i] || 0,
    });
  }
  serie.push({ competencia: mesReferencia, valor: faturamentoMes || 0 });
  return serie;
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

/**
 * Alerta derivado da situação oficial de limites (art. 12 + situações 1 a 8 do
 * item 4.3 das Perguntas e Respostas), medida pela RBA/RBAA. Substitui o alerta
 * antigo, que comparava a RBT12 com o limite — parâmetro errado.
 */
export function alertaDaSituacao(situacao: SituacaoLimites): AlertaLimite {
  const pct = situacao.rba / LIMITE_SIMPLES;
  const mensagem = situacao.mensagens.join(" ");
  if (situacao.efeitoExclusao !== "nenhum") {
    return { nivel: "excedido", percentualLimite: pct, mensagem };
  }
  if (situacao.excedeuSublimite || situacao.icmsIssForaDoDAS) {
    return { nivel: "sublimite", percentualLimite: pct, mensagem };
  }
  if (pct >= 0.8) {
    return {
      nivel: "atencao",
      percentualLimite: pct,
      mensagem:
        "Receita acumulada no ano (RBA) acima de 80% do limite de R$ 4.800.000,00. Acompanhe o faturamento para evitar a exclusão.",
    };
  }
  if (situacao.rba / situacao.sublimite >= 0.8) {
    return {
      nivel: "atencao",
      percentualLimite: pct,
      mensagem: `Receita acumulada no ano (RBA) acima de 80% do sublimite de ICMS/ISS. Ao passar do sublimite, o ICMS/ISS saem do DAS e passam a ser apurados pelo estado/município.`,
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

/**
 * Fator "r" = FS12 / RBT12, TRUNCADO em duas casas decimais sem arredondamento.
 * O PGDAS-D considera 0,2774 como 0,27 (Manual do PGDAS-D 2018 v4, item 8.2.1),
 * de modo que um Fator "r" de 0,2799 ainda enquadra no Anexo V. A comparação
 * anterior usava o valor cheio e podia enquadrar no Anexo III indevidamente.
 */
export function calcularFatorR(
  folhaProLabore12: number,
  rbt12Considerado: number
): { fatorR: number; fatorRBruto: number; enquadramento: string } {
  const fatorRBruto = rbt12Considerado > 0 ? folhaProLabore12 / rbt12Considerado : 0;
  const fatorR = fatorROficial(folhaProLabore12, rbt12Considerado);
  const enquadramento =
    fatorR >= parametros.fatorRLimite
      ? "Anexo III (Fator R ≥ 28%)"
      : "Anexo V (Fator R < 28%)";
  return { fatorR, fatorRBruto, enquadramento };
}

/**
 * Base do Fator "r" (FS12) incluindo encargos, como manda o art. 26, § 1º:
 * remunerações do trabalho e pró-labore MAIS o que foi efetivamente recolhido de
 * contribuição patronal previdenciária e de FGTS.
 *
 * O FGTS (8% da folha de empregados) ficava de fora da base anterior, o que
 * subestimava o Fator "r" — relevante justamente para quem está perto de 28%.
 * A CPP patronal só entra no Anexo IV, onde ela é recolhida fora do DAS.
 */
export function calcularBaseFatorRComEncargos(
  prolaboreMensal: number,
  pagaProLabore: boolean,
  folhaMensal: number,
  temFuncionarios: boolean,
  mesesAtividade: number,
  anexo: Anexo
): { fs12: number; remuneracoes: number; fgts: number; cppPatronal: number } {
  const meses = Math.min(Math.max(mesesAtividade, 0), 12);
  const prolabore = (pagaProLabore ? prolaboreMensal : 0) * meses;
  const folha = (temFuncionarios ? folhaMensal : 0) * meses;
  const remuneracoes = prolabore + folha;
  const fgts = folha * parametros.fgts;
  const cppPatronal = anexo === "IV" ? remuneracoes * parametros.cppPatronal : 0;
  return { fs12: remuneracoes + fgts + cppPatronal, remuneracoes, fgts, cppPatronal };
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
  /** Receita bruta acumulada no ano-calendário do mês projetado. */
  rba: number;
  /** ICMS/ISS já fora do DAS neste mês projetado. */
  icmsIssForaDoDAS: boolean;
  /** Houve segregação de receita no mês (art. 24). */
  houveSegregacao: boolean;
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
  mesReferencia: string,
  opcoes: { sublimite?: number; rbaa?: number | null } = {}
): MesProjetado[] {
  const sublimite = opcoes.sublimite ?? SUBLIMITE_PADRAO;
  const g = crescimentoPctMensal / 100;
  const [anoRef, mesRef] = mesReferencia
    ? mesReferencia.split("-").map(Number)
    : [new Date().getFullYear(), new Date().getMonth() + 1];
  const paBase = `${anoRef}-${String(mesRef).padStart(2, "0")}`;

  // Série por competência: 12 meses históricos + mês de referência.
  const serie = montarSerieMensal(faturamento12Meses, faturamentoMes, paBase);

  const resultado: MesProjetado[] = [];
  let faixaAnterior = 0;

  for (let i = 1; i <= 12; i++) {
    const fatProjetado = faturamentoMes * Math.pow(1 + g, i);
    const d = new Date(anoRef, mesRef - 1 + i, 1);
    const pa = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const competencia = `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

    // RBT12 do mês projetado = soma dos 12 meses imediatamente anteriores.
    const rbt12 = serie.slice(-12).reduce((a, b) => a + b.valor, 0);
    serie.push({ competencia: pa, valor: fatProjetado });

    const situacao = avaliarLimites(serie, pa, sublimite, opcoes.rbaa ?? null);
    const apuracao = apurarDAS({
      anexo,
      rbt12,
      rpa: fatProjetado,
      rba: situacao.rba,
      sublimite,
      icmsIssForaDoDAS: situacao.icmsIssForaDoDAS,
    });

    resultado.push({
      competencia,
      faturamento: fatProjetado,
      rbt12,
      faixa: apuracao.faixa.faixa,
      aliquotaEfetiva: apuracao.aliquotaEfetivaMedia,
      das: apuracao.total,
      passouSublimite: situacao.excedeuSublimite,
      passouLimite: situacao.excedeuLimite,
      mudouFaixa: faixaAnterior > 0 && apuracao.faixa.faixa !== faixaAnterior,
      rba: situacao.rba,
      icmsIssForaDoDAS: situacao.icmsIssForaDoDAS,
      houveSegregacao: apuracao.houveSegregacao,
    });
    faixaAnterior = apuracao.faixa.faixa;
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
  /** Fator "r" truncado em 2 casas, como o PGDAS-D considera. */
  fatorR: number;
  /** Fator "r" sem truncamento (apenas informativo). */
  fatorRBruto: number;
  enquadramentoFatorR: string;
  folhaProLabore12Considerada: number;
  /** Composição do FS12 (remunerações, FGTS e CPP patronal). */
  composicaoFS12: { remuneracoes: number; fgts: number; cppPatronal: number };
  /** Situação de limite e sublimite medida pela RBA/RBAA (art. 12). */
  situacaoLimites: SituacaoLimites;
  /** Apuração do DAS pelas regras dos arts. 21, 22 e 24. */
  apuracao: ApuracaoDAS;
  /** Valor do DAS por tributo (já com teto de ISS e segregação aplicados). */
  dasPorTributo: PorTributo;
  /** ICMS/ISS devidos fora do DAS (apuração estadual/municipal). */
  porFora: TributosPorFora;
  /** RBA do ano-calendário em curso, incluindo o mês de apuração. */
  rba: number;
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
  /** Sublimite de ICMS/ISS vigente na UF: 3.600.000 (padrão) ou 1.800.000. */
  sublimite?: number;
  /** Receita bruta acumulada no ano-calendário ANTERIOR (RBAA), quando conhecida. */
  rbaa?: number | null;
  /** Alíquota de ISS do município, para quando o ISS sai do DAS (fração). */
  aliquotaIssMunicipal?: number;
  /** Alíquota média de ICMS do estado, para quando o ICMS sai do DAS (fração). */
  aliquotaIcmsEstadual?: number;
  /** Incluir FGTS/CPP na base do Fator "r" (art. 26, § 1º). Padrão: true. */
  incluirEncargosFatorR?: boolean;
}

export function calcularTudo(inputs: InputsCalculo): ResultadoCalculo {
  const sublimite = inputs.sublimite ?? SUBLIMITE_PADRAO;
  const mesesAtividade = calcularMesesAtividade(inputs.dataInicio, inputs.mesReferencia);
  const rbt12 = inputs.faturamento12Meses.reduce((a, b) => a + b, 0);
  const rbt12Proporcional = calcularRBT12Proporcional(rbt12, mesesAtividade);
  // Art. 22: a RBT12 do mês de abertura é RPA × 12 e, até o 12º mês, é a média dos
  // meses ANTERIORES × 12 (não a soma dividida pelos meses incluindo o próprio PA).
  const mesesDesdeAbertura = calcularMesesAtividadeReal(inputs.dataInicio, inputs.mesReferencia);
  const rbt12Considerado = calcularRBT12Oficial(
    inputs.faturamento12Meses,
    inputs.faturamentoMes,
    mesesDesdeAbertura
  );
  const faturamentoMedioMensal = rbt12Considerado / 12;

  // Art. 12 / Perguntas e Respostas 4.3: o gatilho de limite e sublimite é a RBA do
  // ano-calendário em curso (incluindo o mês) ou a RBAA, nunca a RBT12.
  const serie = montarSerieMensal(
    inputs.faturamento12Meses,
    inputs.faturamentoMes,
    inputs.mesReferencia
  );
  const situacaoLimites = avaliarLimites(
    serie,
    inputs.mesReferencia,
    sublimite,
    inputs.rbaa ?? null
  );

  const faixaEnquadrada = identificarFaixa(rbt12Considerado, inputs.anexo);

  // Apuração sem retenções: serve de referência para medir as deduções.
  const apuracaoBruta = apurarDAS({
    anexo: inputs.anexo,
    rbt12: rbt12Considerado,
    rpa: inputs.faturamentoMes,
    rba: situacaoLimites.rba,
    sublimite,
    icmsIssForaDoDAS: situacaoLimites.icmsIssForaDoDAS,
  });
  const apuracao = apurarDAS({
    anexo: inputs.anexo,
    rbt12: rbt12Considerado,
    rpa: inputs.faturamentoMes,
    rba: situacaoLimites.rba,
    sublimite,
    icmsIssForaDoDAS: situacaoLimites.icmsIssForaDoDAS,
    pisCofinsRetido: inputs.retencaoPisCofins,
    issRetidoSubstituido: inputs.substituicaoIcmsIss,
    icmsSubstituido: inputs.substituicaoIcmsIss,
  });

  const aliquotaEfetiva = apuracaoBruta.aliquotaEfetivaMedia;
  const dasBruto = apuracaoBruta.total;
  const b = apuracaoBruta.porTributo;
  const reparticao: ReparticaoTributos = {
    irpj: b.irpj,
    csll: b.csll,
    cofins: b.cofins,
    pis: b.pis,
    cpp: b.cpp,
    icms: b.icms,
    iss: b.iss,
    ipi: b.ipi,
    total: apuracaoBruta.total,
  };

  const deducaoPisCofins = inputs.retencaoPisCofins ? b.pis + b.cofins : 0;
  const deducaoIcmsIss = inputs.substituicaoIcmsIss ? b.icms + b.iss : 0;
  const dasAjustado = apuracao.total;

  // ICMS/ISS que saíram do DAS continuam devidos ao estado/município.
  const porFora = tributosPorFora(
    inputs.faturamentoMes,
    situacaoLimites,
    inputs.aliquotaIssMunicipal ?? 0,
    inputs.aliquotaIcmsEstadual ?? 0,
    {
      issRetidoSubstituido: inputs.substituicaoIcmsIss,
      icmsSubstituido: inputs.substituicaoIcmsIss,
    }
  );

  const resProLabore = calcularProLaboreSocios(inputs.socios, inputs.pagaProLabore, inputs.anexo);

  const comEncargos = inputs.incluirEncargosFatorR !== false;
  const baseFatorR = calcularBaseFatorRComEncargos(
    resProLabore.prolaboreTotal,
    inputs.pagaProLabore,
    inputs.folhaPagamento,
    inputs.temFuncionarios,
    mesesAtividade,
    inputs.anexo
  );
  const folhaProLabore12Considerada = inputs.fatorRAuto
    ? comEncargos
      ? baseFatorR.fs12
      : baseFatorR.remuneracoes
    : inputs.folhaProLabore12;
  const composicaoFS12 = inputs.fatorRAuto
    ? comEncargos
      ? { remuneracoes: baseFatorR.remuneracoes, fgts: baseFatorR.fgts, cppPatronal: baseFatorR.cppPatronal }
      : { remuneracoes: baseFatorR.remuneracoes, fgts: 0, cppPatronal: 0 }
    : { remuneracoes: inputs.folhaProLabore12, fgts: 0, cppPatronal: 0 };

  const { fatorR, fatorRBruto, enquadramento: enquadramentoFatorR } = calcularFatorR(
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
    porFora.total +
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
    fatorRBruto,
    enquadramentoFatorR,
    folhaProLabore12Considerada,
    composicaoFS12,
    situacaoLimites,
    apuracao,
    dasPorTributo: apuracao.porTributo,
    porFora,
    rba: situacaoLimites.rba,
    inssFolhaFuncionarios,
    inssDoSocio: resProLabore.inssTotal,
    inssPorSocio: resProLabore.inssPorSocio,
    irrfDoSocio: resProLabore.irrfTotal,
    irrfPorSocio: resProLabore.irrfPorSocio,
    liquidoPorSocio: resProLabore.liquidoPorSocio,
    prolaboreTotal: resProLabore.prolaboreTotal,
    cppPatronalProLabore: resProLabore.cppPatronal,
    prolaboreLiquido: resProLabore.liquidoTotal,
    alertaLimite: alertaDaSituacao(situacaoLimites),
    fgts: resFuncionarios.fgts,
    cppPatronalFolha: resFuncionarios.cppPatronal,
    ratOutrasEntidades: resFuncionarios.ratOutrasEntidades,
    totalEncargosFunc: resFuncionarios.totalEncargos,
    totalTributosEncargos,
    cargaTributariaEfetiva,
  };
}
