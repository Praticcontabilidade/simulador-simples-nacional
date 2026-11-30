/**
 * Motor de cálculo do Simples Nacional fiel às regras da Receita Federal.
 *
 * Base normativa (textos conferidos em 30/11/2026):
 *  - Resolução CGSN nº 140/2018, art. 9º e art. 12   → limites e sublimites
 *  - Resolução CGSN nº 140/2018, art. 21             → alíquota efetiva, percentual
 *                                                      efetivo de cada tributo,
 *                                                      TETO DE 5% DO ISS (inciso III, "a")
 *                                                      e ICMS/ISS da 5ª faixa quando a
 *                                                      RBT12 passa de R$ 3.600.000,00 sem
 *                                                      que o sublimite tenha sido excedido
 *                                                      (inciso III, "b")
 *  - Resolução CGSN nº 140/2018, art. 22             → RBT12, início de atividade
 *  - Resolução CGSN nº 140/2018, art. 24             → segregação da receita do mês em
 *                                                      parcelas P1/P2/P3 quando a RBA
 *                                                      ultrapassa sublimite ou limite
 *  - Resolução CGSN nº 140/2018, art. 26             → Fator "r"
 *  - Manual do PGDAS-D 2018 v4, item 8.1 / Exemplo 8 → truncamento do Fator "r" em 2 casas
 *                                                      e exemplo numérico completo da
 *                                                      segregação (replicado nos testes)
 *
 * Diferenças em relação ao cálculo "ingênuo" (alíquota efetiva × repartição da faixa),
 * que é onde o simulador divergia do PGDAS-D para empresas no topo das faixas:
 *
 *  1. 6ª faixa (RBT12 > 3,6 mi) com sublimite NÃO excedido: a tabela da 6ª faixa traz
 *     ICMS/ISS = 0%, mas o ICMS/ISS continua DEVIDO no DAS, calculado pela fórmula da
 *     5ª faixa e SOMADO à alíquota efetiva da 6ª faixa. Ignorar isso subestima o DAS em
 *     ~4 a 6 pontos percentuais do faturamento.
 *  2. Teto de 5% do ISS: o excedente não desaparece — é redistribuído proporcionalmente
 *     entre os tributos federais da mesma faixa que gerou o ISS.
 *  3. O gatilho de limite/sublimite é a RBA (receita acumulada no ano corrente, incluindo
 *     o mês) ou a RBAA (ano anterior) — NÃO a RBT12.
 *  4. Ultrapassado o sublimite/limite no ano corrente, a receita do mês é segregada em
 *     parcelas com alíquotas distintas (art. 24).
 *  5. O Fator "r" é truncado em 2 casas decimais, sem arredondamento (0,2774 → 0,27).
 */
import { getTabelaAnexo, type Anexo, type FaixaTabela } from "./calculos";

/** Limite geral do Simples Nacional (LC 123/2006, art. 3º, II). */
export const LIMITE_SN = 4_800_000;
/** Sublimite obrigatório de ICMS/ISS (Res. CGSN 140/2018, art. 9º, § 1º). */
export const SUBLIMITE_PADRAO = 3_600_000;
/** Sublimite opcional para UF com participação no PIB até 1% (art. 9º, caput). */
export const SUBLIMITE_REDUZIDO = 1_800_000;
/** Teto do percentual efetivo do ISS (art. 21, III, "a"). */
export const TETO_ISS = 0.05;
/** Fator "r" mínimo para enquadramento no Anexo III (art. 18, § 5º-J, LC 123/2006). */
export const FATOR_R_LIMITE = 0.28;

export type Tributo = "irpj" | "csll" | "cofins" | "pis" | "cpp" | "icms" | "iss" | "ipi";

export const TRIBUTOS_FEDERAIS: Tributo[] = ["irpj", "csll", "cofins", "pis", "cpp", "ipi"];
export const TODOS_TRIBUTOS: Tributo[] = [
  "irpj",
  "csll",
  "cofins",
  "pis",
  "cpp",
  "icms",
  "iss",
  "ipi",
];

/** Percentuais efetivos (frações da receita) por tributo. */
export type PorTributo = Record<Tributo, number>;

export function zeroPorTributo(): PorTributo {
  return { irpj: 0, csll: 0, cofins: 0, pis: 0, cpp: 0, icms: 0, iss: 0, ipi: 0 };
}

function somaPorTributo(p: PorTributo): number {
  return TODOS_TRIBUTOS.reduce((acc, t) => acc + p[t], 0);
}

/**
 * Faixa pela RBT12. Usa apenas o teto de cada faixa, para não existir "vão" entre
 * o `ate` de uma faixa e o `de` da seguinte (ex.: RBT12 = 180.000,005 caía na 6ª faixa).
 */
export function faixaPorRBT12(rbt12: number, anexo: Anexo): FaixaTabela {
  const tabela = getTabelaAnexo(anexo);
  for (const f of tabela) {
    if (rbt12 <= f.ate) return f;
  }
  // Art. 22, § 5º: RBT12 acima do limite e RBA dentro dele → última faixa.
  return tabela[tabela.length - 1];
}

/** Alíquota efetiva: (RBT12 × Aliq − PD) / RBT12 (art. 21, II). */
export function aliquotaEfetivaDaFaixa(rbt12: number, faixa: FaixaTabela): number {
  const base = rbt12 <= 0 ? 1 : rbt12; // art. 21, parágrafo único
  return (base * faixa.aliquotaNominal - faixa.parcelaDeduzir) / base;
}

/**
 * Percentuais de redistribuição do excedente de ISS: participação de cada tributo
 * federal no total dos federais da faixa, renormalizada para 100%
 * (art. 21, III, "a" — "tributos federais da mesma faixa").
 */
function percentuaisRedistribuicao(faixa: FaixaTabela): PorTributo {
  const r = zeroPorTributo();
  const totalFederal = TRIBUTOS_FEDERAIS.reduce((acc, t) => acc + faixa[t], 0);
  if (totalFederal <= 0) return r;
  for (const t of TRIBUTOS_FEDERAIS) r[t] = faixa[t] / totalFederal;
  return r;
}

export interface OpcoesPercentuais {
  /**
   * Base da RBT12 usada na fórmula da 5ª faixa para ICMS/ISS quando a RBT12 está na
   * 6ª faixa (art. 21, III, "b"). Para a parcela que excede o sublimite, o art. 24,
   * I, "b" manda usar a receita bruta máxima da 5ª faixa (o próprio sublimite).
   */
  baseIcmsIss?: number;
  /** Impedimento de recolher ICMS/ISS no Simples já em vigor no PA (art. 12). */
  icmsIssForaDoDAS?: boolean;
  /** Retenção/substituição tributária de ISS na receita. */
  issRetidoSubstituido?: boolean;
  /** Substituição tributária / monofásico de ICMS na receita. */
  icmsSubstituido?: boolean;
  /** Retenção de PIS/COFINS na fonte. */
  pisCofinsRetido?: boolean;
}

export interface ResultadoPercentuais {
  faixa: FaixaTabela;
  /** Alíquota efetiva da faixa da RBT12 (sem o acréscimo de ICMS/ISS da 5ª faixa). */
  aliquotaEfetivaFaixa: number;
  /** Alíquota total aplicada sobre a receita (soma dos percentuais efetivos). */
  aliquotaTotal: number;
  percentuais: PorTributo;
  /** Percentual de ISS antes do teto de 5%. */
  issAntesTeto: number;
  /** Excedente de ISS redistribuído aos federais. */
  issExcedenteRedistribuido: number;
  /** true quando o ICMS/ISS veio da fórmula da 5ª faixa (art. 21, III, "b"). */
  icmsIssPelaQuintaFaixa: boolean;
  /** Faixa usada como base da redistribuição do excedente de ISS. */
  faixaRedistribuicao: FaixaTabela;
}

/**
 * Percentuais efetivos por tributo para uma RBT12 e um anexo (art. 21).
 * Esta é a função que o simulador usava de forma simplificada.
 */
export function percentuaisEfetivos(
  rbt12: number,
  anexo: Anexo,
  opcoes: OpcoesPercentuais = {}
): ResultadoPercentuais {
  const rbt12Base = rbt12 <= 0 ? 1 : rbt12;
  const tabela = getTabelaAnexo(anexo);
  const faixa = faixaPorRBT12(rbt12Base, anexo);
  const faixa5 = tabela[4];
  const aliquotaEfetivaFaixa = aliquotaEfetivaDaFaixa(rbt12Base, faixa);

  const percentuais = zeroPorTributo();
  for (const t of TODOS_TRIBUTOS) percentuais[t] = aliquotaEfetivaFaixa * faixa[t];

  // --- art. 21, III, "b": RBT12 acima do teto da 5ª faixa e sublimite não excedido.
  // A 6ª faixa tem ICMS/ISS = 0 na tabela, mas o tributo continua devido no DAS,
  // calculado pela fórmula da 5ª faixa e SOMADO à alíquota efetiva da 6ª faixa.
  const acimaDaQuintaFaixa = rbt12Base > faixa5.ate;
  const icmsIssForaDoDAS = opcoes.icmsIssForaDoDAS === true;
  let icmsIssPelaQuintaFaixa = false;
  let faixaRedistribuicao = faixa;

  if (acimaDaQuintaFaixa && !icmsIssForaDoDAS) {
    const baseIcmsIss = opcoes.baseIcmsIss ?? rbt12Base;
    const baseSegura = baseIcmsIss <= 0 ? 1 : baseIcmsIss;
    const pct5 = (baseSegura * faixa5.aliquotaNominal - faixa5.parcelaDeduzir) / baseSegura;
    percentuais.icms = pct5 * faixa5.icms;
    percentuais.iss = pct5 * faixa5.iss;
    icmsIssPelaQuintaFaixa = true;
    faixaRedistribuicao = faixa5;
  }

  if (icmsIssForaDoDAS) {
    // Impedido de recolher ICMS/ISS no Simples: só os federais vão no DAS.
    // O ICMS/ISS passa a ser apurado pelas regras do estado/município (por fora).
    percentuais.icms = 0;
    percentuais.iss = 0;
  }

  // --- art. 21, III, "a": teto de 5% do ISS, com redistribuição do excedente.
  const issAntesTeto = percentuais.iss;
  let issExcedenteRedistribuido = 0;
  if (percentuais.iss > TETO_ISS) {
    issExcedenteRedistribuido = percentuais.iss - TETO_ISS;
    percentuais.iss = TETO_ISS;
    const redist = percentuaisRedistribuicao(faixaRedistribuicao);
    for (const t of TRIBUTOS_FEDERAIS) {
      percentuais[t] += issExcedenteRedistribuido * redist[t];
    }
  }

  // --- Retenções e substituições: o tributo sai do DAS.
  if (opcoes.issRetidoSubstituido) percentuais.iss = 0;
  if (opcoes.icmsSubstituido) percentuais.icms = 0;
  if (opcoes.pisCofinsRetido) {
    percentuais.pis = 0;
    percentuais.cofins = 0;
  }

  return {
    faixa,
    aliquotaEfetivaFaixa,
    aliquotaTotal: somaPorTributo(percentuais),
    percentuais,
    issAntesTeto,
    issExcedenteRedistribuido,
    icmsIssPelaQuintaFaixa,
    faixaRedistribuicao,
  };
}

/**
 * Percentuais da parcela que excede o limite de R$ 4.800.000,00
 * (art. 24, II: federais calculados com RBT12 travada em 4,8 mi na 6ª faixa).
 */
export function percentuaisAcimaDoLimite(
  anexo: Anexo,
  sublimite: number,
  opcoes: OpcoesPercentuais = {}
): ResultadoPercentuais {
  const tabela = getTabelaAnexo(anexo);
  const faixa6 = tabela[5];
  const faixa5 = tabela[4];
  const aliquotaEfetivaFaixa =
    (LIMITE_SN * faixa6.aliquotaNominal - faixa6.parcelaDeduzir) / LIMITE_SN;

  const percentuais = zeroPorTributo();
  for (const t of TRIBUTOS_FEDERAIS) percentuais[t] = aliquotaEfetivaFaixa * faixa6[t];

  let issAntesTeto = 0;
  let issExcedenteRedistribuido = 0;
  if (!opcoes.icmsIssForaDoDAS) {
    const base = opcoes.baseIcmsIss ?? sublimite;
    const baseSegura = base <= 0 ? 1 : base;
    const pct5 = (baseSegura * faixa5.aliquotaNominal - faixa5.parcelaDeduzir) / baseSegura;
    percentuais.icms = pct5 * faixa5.icms;
    percentuais.iss = pct5 * faixa5.iss;
    issAntesTeto = percentuais.iss;
    if (percentuais.iss > TETO_ISS) {
      issExcedenteRedistribuido = percentuais.iss - TETO_ISS;
      percentuais.iss = TETO_ISS;
      const redist = percentuaisRedistribuicao(faixa5);
      for (const t of TRIBUTOS_FEDERAIS) {
        percentuais[t] += issExcedenteRedistribuido * redist[t];
      }
    }
  }

  if (opcoes.issRetidoSubstituido) percentuais.iss = 0;
  if (opcoes.icmsSubstituido) percentuais.icms = 0;
  if (opcoes.pisCofinsRetido) {
    percentuais.pis = 0;
    percentuais.cofins = 0;
  }

  return {
    faixa: faixa6,
    aliquotaEfetivaFaixa,
    aliquotaTotal: somaPorTributo(percentuais),
    percentuais,
    issAntesTeto,
    issExcedenteRedistribuido,
    icmsIssPelaQuintaFaixa: !opcoes.icmsIssForaDoDAS,
    faixaRedistribuicao: faixa5,
  };
}

// ---------------------------------------------------------------- Art. 24
export interface SegregacaoReceita {
  /** Parcela da receita do mês que não excede o sublimite. */
  p1: number;
  /** Parcela que excede o sublimite, mas não o limite de R$ 4,8 mi. */
  p2: number;
  /** Parcela que excede o limite de R$ 4,8 mi. */
  p3: number;
  /** Razão do art. 24, § 2º (excesso de sublimite / receita do mês). */
  razaoSublimite: number;
  /** Razão do art. 24, § 4º (excesso de limite / receita do mês). */
  razaoLimite: number;
}

/**
 * Segrega a receita do mês (RPA) conforme o art. 24, §§ 2º a 7º, a partir da
 * receita bruta acumulada no ano corrente INCLUINDO o mês (RBA).
 */
export function segregarReceita(
  rpa: number,
  rba: number,
  sublimite: number
): SegregacaoReceita {
  if (rpa <= 0) {
    return { p1: 0, p2: 0, p3: 0, razaoSublimite: 0, razaoLimite: 0 };
  }
  const excessoSublimite = Math.min(rpa, Math.max(0, rba - sublimite));
  const excessoLimite = Math.min(rpa, Math.max(0, rba - LIMITE_SN));
  const razaoSublimite = excessoSublimite / rpa;
  const razaoLimite = excessoLimite / rpa;
  return {
    p1: (1 - razaoSublimite) * rpa,
    p2: (razaoSublimite - razaoLimite) * rpa,
    p3: razaoLimite * rpa,
    razaoSublimite,
    razaoLimite,
  };
}

// ----------------------------------------------- Situação de limites (art. 12)
export type EfeitoImpedimento =
  | "nenhum"
  | "desde_janeiro"
  | "mes_seguinte"
  | "ano_seguinte";

export type EfeitoExclusao = "nenhum" | "mes_seguinte" | "ano_seguinte" | "vedado_optar";

export interface SituacaoLimites {
  sublimite: number;
  /** Receita bruta acumulada no ano corrente, incluindo o mês de apuração. */
  rba: number;
  /** Receita bruta acumulada no ano-calendário anterior (quando conhecida). */
  rbaa: number | null;
  excedeuSublimite: boolean;
  excessoSublimite: number;
  /** Excesso em relação ao sublimite, em fração (0,25 = 25%). */
  excessoSublimitePct: number;
  excedeuLimite: boolean;
  excessoLimite: number;
  excessoLimitePct: number;
  efeitoImpedimento: EfeitoImpedimento;
  efeitoExclusao: EfeitoExclusao;
  /** ICMS/ISS já fora do DAS no PA calculado. */
  icmsIssForaDoDAS: boolean;
  /** Competência (AAAA-MM) em que o ICMS/ISS sai do DAS, quando aplicável. */
  competenciaImpedimento: string | null;
  mensagens: string[];
}

function somaAno(serie: { competencia: string; valor: number }[], ano: number): number {
  return serie
    .filter((m) => Number(m.competencia.slice(0, 4)) === ano)
    .reduce((a, b) => a + b.valor, 0);
}

function proximaCompetencia(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const d = new Date(ano, mes, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Avalia limite e sublimite conforme art. 12 e as situações 1 a 8 do item 4.3 das
 * Perguntas e Respostas do Simples Nacional. O parâmetro é a RBA/RBAA, não a RBT12.
 *
 * @param serie      receitas mensais conhecidas (AAAA-MM → valor), incluindo o PA
 * @param pa         competência do período de apuração (AAAA-MM)
 * @param sublimite  sublimite vigente na UF (1,8 mi ou 3,6 mi)
 * @param rbaaInformada receita acumulada no ano anterior, quando conhecida fora da série
 */
export function avaliarLimites(
  serie: { competencia: string; valor: number }[],
  pa: string,
  sublimite: number = SUBLIMITE_PADRAO,
  rbaaInformada: number | null = null
): SituacaoLimites {
  const anoPA = Number(pa.slice(0, 4));
  const doAno = serie
    .filter((m) => Number(m.competencia.slice(0, 4)) === anoPA && m.competencia <= pa)
    .sort((a, b) => a.competencia.localeCompare(b.competencia));

  const rba = doAno.reduce((a, b) => a + b.valor, 0);
  const somaAnoAnterior = somaAno(serie, anoPA - 1);
  const rbaa = rbaaInformada ?? (somaAnoAnterior > 0 ? somaAnoAnterior : null);

  const excessoSublimite = Math.max(0, rba - sublimite);
  const excessoLimite = Math.max(0, rba - LIMITE_SN);
  const excessoSublimitePct = sublimite > 0 ? excessoSublimite / sublimite : 0;
  const excessoLimitePct = excessoLimite / LIMITE_SN;

  const mensagens: string[] = [];

  // --- ano anterior
  let impedidoDesdeJaneiro = false;
  let exclusaoVedada = false;
  if (rbaa !== null && rbaa > LIMITE_SN) {
    exclusaoVedada = true;
    mensagens.push(
      `RBAA de ${brl(rbaa)} ultrapassou R$ 4.800.000,00 — a empresa não podia optar/permanecer no Simples neste ano-calendário.`
    );
  } else if (rbaa !== null && rbaa > sublimite) {
    impedidoDesdeJaneiro = true;
    mensagens.push(
      `RBAA de ${brl(rbaa)} ultrapassou o sublimite de ${brl(sublimite)} — ICMS/ISS fora do DAS desde janeiro de ${anoPA} (apuração estadual/municipal todo o ano).`
    );
  }

  // --- ano corrente: em que mês o excesso passou de 20% do sublimite
  let competenciaExcesso20: string | null = null;
  let acumulado = 0;
  for (const m of doAno) {
    acumulado += m.valor;
    if (acumulado > sublimite * 1.2) {
      competenciaExcesso20 = m.competencia;
      break;
    }
  }

  let efeitoImpedimento: EfeitoImpedimento = "nenhum";
  let competenciaImpedimento: string | null = null;

  if (impedidoDesdeJaneiro) {
    efeitoImpedimento = "desde_janeiro";
    competenciaImpedimento = `${anoPA}-01`;
  } else if (competenciaExcesso20) {
    efeitoImpedimento = "mes_seguinte";
    competenciaImpedimento = proximaCompetencia(competenciaExcesso20);
    mensagens.push(
      `Excesso de receita acima de 20% do sublimite em ${formatarCompetencia(competenciaExcesso20)} — ICMS/ISS fora do DAS a partir de ${formatarCompetencia(competenciaImpedimento)} (art. 12, § 1º, I).`
    );
  } else if (excessoSublimite > 0) {
    efeitoImpedimento = "ano_seguinte";
    competenciaImpedimento = `${anoPA + 1}-01`;
    mensagens.push(
      `RBA de ${brl(rba)} ultrapassou o sublimite de ${brl(sublimite)} em até 20% — ICMS/ISS fora do DAS a partir de janeiro de ${anoPA + 1} (art. 12, § 1º, II). Até dezembro, a parcela da receita que excede o sublimite tem cálculo próprio (art. 24).`
    );
  }

  // --- exclusão pelo limite geral
  let efeitoExclusao: EfeitoExclusao = "nenhum";
  if (exclusaoVedada) {
    efeitoExclusao = "vedado_optar";
  } else if (excessoLimite > 0) {
    if (excessoLimitePct > 0.2) {
      efeitoExclusao = "mes_seguinte";
      mensagens.push(
        `RBA de ${brl(rba)} ultrapassou R$ 4.800.000,00 em mais de 20% — exclusão do Simples a partir do mês seguinte ao do excesso.`
      );
    } else {
      efeitoExclusao = "ano_seguinte";
      mensagens.push(
        `RBA de ${brl(rba)} ultrapassou R$ 4.800.000,00 em até 20% — exclusão do Simples a partir de janeiro de ${anoPA + 1}. A parcela excedente tem cálculo próprio (art. 24, II).`
      );
    }
  }

  const icmsIssForaDoDAS =
    efeitoImpedimento === "desde_janeiro" ||
    (competenciaImpedimento !== null &&
      efeitoImpedimento === "mes_seguinte" &&
      pa >= competenciaImpedimento);

  return {
    sublimite,
    rba,
    rbaa,
    excedeuSublimite: excessoSublimite > 0,
    excessoSublimite,
    excessoSublimitePct,
    excedeuLimite: excessoLimite > 0,
    excessoLimite,
    excessoLimitePct,
    efeitoImpedimento,
    efeitoExclusao,
    icmsIssForaDoDAS,
    competenciaImpedimento,
    mensagens,
  };
}

function brl(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarCompetencia(c: string): string {
  const [ano, mes] = c.split("-");
  return `${mes}/${ano}`;
}

// ---------------------------------------------------------------- Fator "r"
/**
 * Fator "r" = FS12 / RBT12, TRUNCADO em 2 casas decimais sem arredondamento
 * (Manual do PGDAS-D 2018 v4, item 8.2.1: 0,2774 é considerado 0,27).
 * Regras de contorno conforme art. 26, § 7º.
 */
export function fatorR(fs12: number, rbt12: number): number {
  if (fs12 <= 0 && rbt12 <= 0) return 0.01;
  if (fs12 > 0 && rbt12 <= 0) return 0.28;
  if (fs12 <= 0 && rbt12 > 0) return 0.01;
  return Math.floor((fs12 / rbt12) * 100) / 100;
}

export function anexoPorFatorR(fator: number): "III" | "V" {
  return fator >= FATOR_R_LIMITE ? "III" : "V";
}

// -------------------------------------------------------- Apuração completa
export interface EntradaApuracao {
  anexo: Anexo;
  /** Receita bruta acumulada nos 12 meses anteriores ao PA. */
  rbt12: number;
  /** Receita bruta do período de apuração (RPA). */
  rpa: number;
  /** Receita bruta acumulada no ano corrente, incluindo o PA. */
  rba: number;
  sublimite?: number;
  icmsIssForaDoDAS?: boolean;
  issRetidoSubstituido?: boolean;
  icmsSubstituido?: boolean;
  pisCofinsRetido?: boolean;
}

export interface ParcelaApurada {
  rotulo: "P1" | "P2" | "P3";
  descricao: string;
  receita: number;
  aliquota: number;
  valor: number;
  percentuais: PorTributo;
  detalhe: ResultadoPercentuais;
}

export interface ApuracaoDAS {
  segregacao: SegregacaoReceita;
  parcelas: ParcelaApurada[];
  /** Valor do DAS por tributo. */
  porTributo: PorTributo;
  /** Valor total do DAS. */
  total: number;
  /** Alíquota efetiva média sobre a receita do mês. */
  aliquotaEfetivaMedia: number;
  /** Alíquota efetiva da faixa, sem segregação (referência). */
  aliquotaEfetivaFaixa: number;
  faixa: FaixaTabela;
  /** true se houve segregação de receita (art. 24). */
  houveSegregacao: boolean;
  /** true se o ICMS/ISS foi calculado pela fórmula da 5ª faixa (art. 21, III, "b"). */
  icmsIssPelaQuintaFaixa: boolean;
  issAntesTeto: number;
  issExcedenteRedistribuido: number;
}

/** Apura o DAS do mês aplicando art. 21, 22 e 24 na ordem correta. */
export function apurarDAS(e: EntradaApuracao): ApuracaoDAS {
  const sublimite = e.sublimite ?? SUBLIMITE_PADRAO;
  const opcoesComuns: OpcoesPercentuais = {
    icmsIssForaDoDAS: e.icmsIssForaDoDAS,
    issRetidoSubstituido: e.issRetidoSubstituido,
    icmsSubstituido: e.icmsSubstituido,
    pisCofinsRetido: e.pisCofinsRetido,
  };

  const segregacao = segregarReceita(e.rpa, e.rba, sublimite);
  const parcelas: ParcelaApurada[] = [];

  // P1 — não excede o sublimite: alíquotas normais (art. 21), com ICMS/ISS da 5ª
  // faixa calculado sobre a própria RBT12 quando a RBT12 passou de 3,6 mi.
  const d1 = percentuaisEfetivos(e.rbt12, e.anexo, { ...opcoesComuns, baseIcmsIss: e.rbt12 });
  if (segregacao.p1 > 0 || segregacao.p2 + segregacao.p3 === 0) {
    parcelas.push({
      rotulo: "P1",
      descricao: "Parcela da receita que não excede o sublimite",
      receita: segregacao.p1,
      aliquota: d1.aliquotaTotal,
      valor: segregacao.p1 * d1.aliquotaTotal,
      percentuais: d1.percentuais,
      detalhe: d1,
    });
  }

  // P2 — excede o sublimite, não o limite: ICMS/ISS travados no sublimite
  // (art. 24, I, "b", item 2).
  if (segregacao.p2 > 0) {
    const d2 = percentuaisEfetivos(e.rbt12, e.anexo, {
      ...opcoesComuns,
      baseIcmsIss: sublimite,
    });
    parcelas.push({
      rotulo: "P2",
      descricao: "Parcela que excede o sublimite (ICMS/ISS travados no sublimite)",
      receita: segregacao.p2,
      aliquota: d2.aliquotaTotal,
      valor: segregacao.p2 * d2.aliquotaTotal,
      percentuais: d2.percentuais,
      detalhe: d2,
    });
  }

  // P3 — excede R$ 4,8 mi: federais travados em 4,8 mi na 6ª faixa (art. 24, II).
  if (segregacao.p3 > 0) {
    const d3 = percentuaisAcimaDoLimite(e.anexo, sublimite, opcoesComuns);
    parcelas.push({
      rotulo: "P3",
      descricao: "Parcela que excede R$ 4.800.000,00 (alíquotas máximas)",
      receita: segregacao.p3,
      aliquota: d3.aliquotaTotal,
      valor: segregacao.p3 * d3.aliquotaTotal,
      percentuais: d3.percentuais,
      detalhe: d3,
    });
  }

  const porTributo = zeroPorTributo();
  for (const p of parcelas) {
    for (const t of TODOS_TRIBUTOS) porTributo[t] += p.receita * p.percentuais[t];
  }
  const total = somaPorTributo(porTributo);

  return {
    segregacao,
    parcelas,
    porTributo,
    total,
    aliquotaEfetivaMedia: e.rpa > 0 ? total / e.rpa : 0,
    aliquotaEfetivaFaixa: d1.aliquotaEfetivaFaixa,
    faixa: d1.faixa,
    houveSegregacao: segregacao.p2 + segregacao.p3 > 0,
    icmsIssPelaQuintaFaixa: d1.icmsIssPelaQuintaFaixa,
    issAntesTeto: d1.issAntesTeto,
    issExcedenteRedistribuido: d1.issExcedenteRedistribuido,
  };
}

// ------------------------------------------------- ICMS/ISS fora do Simples
export interface TributosPorFora {
  iss: number;
  icms: number;
  total: number;
  motivo: string | null;
}

/**
 * Quando o ICMS/ISS saem do DAS, eles continuam devidos — pelas regras do
 * município/estado. O simulador precisa somar esse custo para não subestimar a
 * carga total (era onde o total ficava artificialmente menor na 6ª faixa).
 */
export function tributosPorFora(
  receitaMes: number,
  situacao: SituacaoLimites,
  aliquotaIssMunicipal: number,
  aliquotaIcmsEstadual: number,
  opcoes: { issRetidoSubstituido?: boolean; icmsSubstituido?: boolean } = {}
): TributosPorFora {
  if (!situacao.icmsIssForaDoDAS) {
    return { iss: 0, icms: 0, total: 0, motivo: null };
  }
  const iss = opcoes.issRetidoSubstituido ? 0 : receitaMes * aliquotaIssMunicipal;
  const icms = opcoes.icmsSubstituido ? 0 : receitaMes * aliquotaIcmsEstadual;
  return {
    iss,
    icms,
    total: iss + icms,
    motivo:
      situacao.efeitoImpedimento === "desde_janeiro"
        ? "Sublimite excedido no ano anterior (RBAA) — ICMS/ISS fora do DAS todo o ano."
        : "Impedimento de recolher ICMS/ISS no Simples em vigor neste período.",
  };
}
