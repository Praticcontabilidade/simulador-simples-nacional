/**
 * Integração com a API Integra Contador (Serpro/RFB).
 *
 * O simulador roda no navegador e a API exige mTLS com certificado e-CNPJ A1 mais
 * OAuth2, o que o navegador não faz. Por isso a integração é feita pela ponte
 * local do projeto "Integra Contador", que fala com a API e produz um
 * "Pacote Simulador" (JSON). Aqui o simulador apenas:
 *
 *   1. lê o pacote (arquivo escolhido pelo contador ou servidor local 127.0.0.1:8765);
 *   2. preenche as entradas da simulação com os dados reais da declaração;
 *   3. compara o resultado do simulador com o que a Receita apurou.
 *
 * Nada de certificado, senha ou token passa por aqui.
 *
 * Gerar os pacotes (no projeto Integra Contador):
 *   python ponte_simulador.py exportar --cnpj 00.000.000/0000-00
 *   python ponte_simulador.py servir
 */
import type { Anexo } from "./calculos";
import type { PorTributo, Tributo } from "./calculosOficiais";

/** Versão do schema do pacote que este simulador entende. */
export const PACOTE_VERSAO_SUPORTADA = 1;

/** Dentro do sistema da Pratic (servidor com login) os pacotes vêm do próprio endereço; fora dele, da ponte local. */
export const NO_SERVIDOR = import.meta.env.VITE_NO_SERVIDOR === "1";
export const PONTE_URL_PADRAO = NO_SERVIDOR ? "" : "http://127.0.0.1:8765";

export interface PacoteEntradas {
  nomeEmpresa: string;
  cnpj: string;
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
  crescimentoPctMensal: number;
  sublimite?: number;
  rbaa?: number | null;
  aliquotaIssMunicipal?: number;
  aliquotaIcmsEstadual?: number;
  incluirEncargosFatorR?: boolean;
}

export interface PacoteOficial {
  fonte: "declaracao_pdf" | "transdeclaracao_sem_transmissao" | string;
  numeroDeclaracao: string | null;
  dataHoraTransmissao: string | null;
  rbt12: number | null;
  rba: number | null;
  rbaa?: number | null;
  fs12: number | null;
  fatorR: number | null;
  /** Sublimite vigente para o estabelecimento, como consta na seção 2.7. */
  sublimite?: number | null;
  /** "Impedido de recolher ICMS/ISS no DAS" declarado pela própria RFB. */
  impedidoIcmsIss?: boolean | null;
  municipio?: string | null;
  uf?: string | null;
  porTributo: Partial<Record<Tributo, number>>;
  total: number | null;
  atividades: string[];
  anexos: string[];
  mensagens: string[];
}

export interface PacoteFiscal {
  regimeApuracao: "competencia" | "caixa" | null;
  temMensagensNovasCaixaPostal: boolean | null;
  situacaoFiscal: string | null;
  pendencias: Record<string, unknown>[];
  parcelamentos: Record<string, unknown>[];
  dasDoPeriodo: Record<string, unknown> | null;
  declaracoesDoAno: {
    periodoApuracao: string;
    tipoOperacao?: string | null;
    numeroDeclaracao?: string | null;
    dataHoraTransmissao?: string | null;
    malha?: string | null;
    numeroDas?: string | null;
    dasPago?: unknown;
  }[];
}

export interface PacoteOrigem {
  ambiente: string;
  geradoEm: string;
  servicosChamados: string[];
  chamadasCobradas: number;
  avisos: string[];
}

export interface PacoteSimulador {
  versao: number;
  entradas: PacoteEntradas;
  oficial: PacoteOficial | null;
  fiscal: PacoteFiscal;
  origem: PacoteOrigem;
}

export interface ResumoPacote {
  cnpj: string;
  pa: string;
  arquivo: string;
  nomeEmpresa: string;
  anexo: string | null;
  faturamentoMes: number | null;
  geradoEm: string | null;
}

export class ErroPacote extends Error {}

const ANEXOS_VALIDOS: Anexo[] = ["I", "II", "III", "IV", "V"];

/**
 * Valida a estrutura de um pacote vindo de fora. O pacote é um arquivo escolhido
 * pelo contador ou a resposta de um servidor local, então nada é assumido: campo
 * faltando ou com tipo errado vira erro, não um número errado no cálculo.
 */
export function validarPacote(bruto: unknown): PacoteSimulador {
  if (typeof bruto !== "object" || bruto === null) {
    throw new ErroPacote("O arquivo não contém um pacote válido (JSON esperado).");
  }
  const p = bruto as Record<string, unknown>;
  const versao = Number(p.versao);
  if (!Number.isFinite(versao)) {
    throw new ErroPacote("Pacote sem o campo 'versao'. Gere novamente com a ponte atual.");
  }
  if (versao > PACOTE_VERSAO_SUPORTADA) {
    throw new ErroPacote(
      `Pacote na versão ${versao}, mas este simulador entende até a versão ${PACOTE_VERSAO_SUPORTADA}. Atualize o simulador.`
    );
  }
  const e = p.entradas as Record<string, unknown> | undefined;
  if (!e || typeof e !== "object") {
    throw new ErroPacote("Pacote sem o bloco 'entradas'.");
  }
  const serie = e.faturamento12Meses;
  if (!Array.isArray(serie) || serie.length !== 12 || serie.some((v) => typeof v !== "number")) {
    throw new ErroPacote(
      "O pacote precisa trazer 'faturamento12Meses' com 12 valores numéricos."
    );
  }
  const anexo = String(e.anexo ?? "");
  if (!ANEXOS_VALIDOS.includes(anexo as Anexo)) {
    throw new ErroPacote(`Anexo inválido no pacote: ${anexo || "(vazio)"}.`);
  }
  if (!/^\d{4}-\d{2}$/.test(String(e.mesReferencia ?? ""))) {
    throw new ErroPacote("O pacote precisa trazer 'mesReferencia' no formato AAAA-MM.");
  }
  return bruto as PacoteSimulador;
}

/** Campos da simulação a aplicar a partir do pacote. */
export function entradasDoPacote(pacote: PacoteSimulador): Partial<PacoteEntradas> {
  const e = pacote.entradas;
  const campos: Partial<PacoteEntradas> = {
    nomeEmpresa: e.nomeEmpresa || "",
    anexo: e.anexo,
    mesReferencia: e.mesReferencia,
    faturamento12Meses: e.faturamento12Meses.map((v) => Number(v) || 0),
    faturamentoMes: Number(e.faturamentoMes) || 0,
    substituicaoIcmsIss: Boolean(e.substituicaoIcmsIss),
    retencaoPisCofins: Boolean(e.retencaoPisCofins),
  };
  // Só sobrescreve o que a declaração realmente informou.
  if (e.dataInicio) campos.dataInicio = e.dataInicio;
  if (typeof e.sublimite === "number" && e.sublimite > 0) campos.sublimite = e.sublimite;
  if (typeof e.rbaa === "number") campos.rbaa = e.rbaa;
  if (typeof e.folhaProLabore12 === "number" && e.folhaProLabore12 > 0) {
    campos.folhaProLabore12 = e.folhaProLabore12;
    campos.fatorRAuto = false;
  }
  if (typeof e.aliquotaIssMunicipal === "number" && e.aliquotaIssMunicipal > 0) {
    campos.aliquotaIssMunicipal = e.aliquotaIssMunicipal;
  }
  if (typeof e.aliquotaIcmsEstadual === "number" && e.aliquotaIcmsEstadual > 0) {
    campos.aliquotaIcmsEstadual = e.aliquotaIcmsEstadual;
  }
  return campos;
}

// -------------------------------------------------------------- Conferência
export interface LinhaConferencia {
  tributo: Tributo | "total";
  rotulo: string;
  simulador: number;
  oficial: number | null;
  diferenca: number | null;
  /** Diferença relativa ao valor oficial; null quando não há valor oficial. */
  diferencaPct: number | null;
  /** Diferença acima da tolerância de centavos. */
  divergente: boolean;
}

export interface Conferencia {
  fonte: string;
  linhas: LinhaConferencia[];
  /** Soma das diferenças em módulo. */
  diferencaAbsoluta: number;
  divergencias: number;
  /** Mensagem pronta para o contador. */
  veredito: string;
  /** Alertas de premissa (ex.: a declaração tem mais de um anexo). */
  alertas: string[];
}

const ROTULOS: Record<Tributo, string> = {
  irpj: "IRPJ",
  csll: "CSLL",
  cofins: "COFINS",
  pis: "PIS/PASEP",
  cpp: "INSS/CPP",
  icms: "ICMS",
  iss: "ISS",
  ipi: "IPI",
};

const ORDEM: Tributo[] = ["irpj", "csll", "cofins", "pis", "cpp", "icms", "iss", "ipi"];

function fmtBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Tolerância da comparação.
 *
 * O total do DAS tem de bater em centavos. Já o valor de cada tributo carrega o
 * arredondamento que o próprio PGDAS-D aplica aos percentuais de redistribuição
 * do excedente de ISS (o manual usa 6,02% onde a razão exata é 6,0150%), o que
 * produz diferenças proporcionais ao valor. Por isso a tolerância por tributo é
 * relativa: 0,01% do valor, com piso de R$ 0,02.
 */
const TOLERANCIA_TOTAL = 0.02;

function toleranciaTributo(valorOficial: number): number {
  return Math.max(TOLERANCIA_TOTAL, Math.abs(valorOficial) * 0.0001);
}

/**
 * Compara o DAS calculado pelo simulador com o que a Receita apurou no mesmo
 * período. É o teste que importa: se bater, o simulador está calculando igual ao
 * PGDAS-D para aquela empresa.
 */
export function compararComOficial(
  dasPorTributo: PorTributo,
  dasTotal: number,
  oficial: PacoteOficial | null,
  avisos: string[] = [],
  /**
   * O que o simulador concluiu sobre limite e sublimite. A declaração afirma o
   * sublimite vigente e se o ICMS/ISS já está fora do DAS (seção 2.7); divergir
   * disso é erro de premissa, não de aritmética, e os valores podem até "bater"
   * por coincidência. Por isso a comparação confere as duas coisas.
   */
  situacao?: { icmsIssForaDoDAS: boolean; sublimite: number; rba: number } | null
): Conferencia {
  const alertas = [...avisos];

  if (oficial && situacao) {
    if (
      typeof oficial.impedidoIcmsIss === "boolean" &&
      oficial.impedidoIcmsIss !== situacao.icmsIssForaDoDAS
    ) {
      alertas.push(
        oficial.impedidoIcmsIss
          ? "A declaração diz que a empresa ESTÁ impedida de recolher ICMS/ISS no DAS, mas o simulador concluiu que não. Confira a RBAA e a receita do ano."
          : "A declaração diz que a empresa NÃO está impedida de recolher ICMS/ISS no DAS, mas o simulador concluiu que está. Confira a RBAA e a receita do ano."
      );
    }
    if (
      typeof oficial.sublimite === "number" &&
      oficial.sublimite > 0 &&
      Math.abs(oficial.sublimite - situacao.sublimite) > 1
    ) {
      alertas.push(
        `Sublimite divergente: a declaração traz ${fmtBRL(oficial.sublimite)} e o simulador está usando ${fmtBRL(situacao.sublimite)}.`
      );
    }
    if (
      typeof oficial.rba === "number" &&
      oficial.rba > 0 &&
      Math.abs(oficial.rba - situacao.rba) > 1
    ) {
      alertas.push(
        `RBA divergente: a declaração traz ${fmtBRL(oficial.rba)} e o simulador calculou ${fmtBRL(situacao.rba)} a partir da série de 12 meses. O ano pode ter meses fora da série.`
      );
    }
  }
  if (!oficial || (!oficial.total && Object.keys(oficial.porTributo ?? {}).length === 0)) {
    return {
      fonte: oficial?.fonte ?? "nenhuma",
      linhas: [],
      diferencaAbsoluta: 0,
      divergencias: 0,
      veredito:
        "O pacote não trouxe os valores apurados pela Receita. Rode 'python ponte_simulador.py conferir' (chamada cobrada) para comparar com o cálculo oficial.",
      alertas,
    };
  }

  if (oficial.fonte === "declaracao_pdf") {
    alertas.push(
      "Valores oficiais lidos do PDF da declaração. Para a comparação definitiva, use a conferência pelo TRANSDECLARACAO11 (sem transmissão)."
    );
  }
  if (oficial.anexos && oficial.anexos.length > 1) {
    alertas.push(
      `A declaração tem receitas em mais de um anexo (${oficial.anexos.join(", ")}). O simulador calcula um anexo por vez, então a comparação do total não fecha.`
    );
  }

  const linhas: LinhaConferencia[] = [];
  let diferencaAbsoluta = 0;
  let divergencias = 0;

  for (const t of ORDEM) {
    const sim = dasPorTributo[t] ?? 0;
    const of = oficial.porTributo?.[t];
    const temOficial = typeof of === "number";
    if (!temOficial && sim === 0) continue;
    const dif = temOficial ? sim - (of as number) : null;
    const divergente = dif !== null && Math.abs(dif) > toleranciaTributo(of as number);
    if (dif !== null) diferencaAbsoluta += Math.abs(dif);
    if (divergente) divergencias++;
    linhas.push({
      tributo: t,
      rotulo: ROTULOS[t],
      simulador: sim,
      oficial: temOficial ? (of as number) : null,
      diferenca: dif,
      diferencaPct: temOficial && (of as number) !== 0 ? (sim - (of as number)) / (of as number) : null,
      divergente,
    });
  }

  const difTotal = oficial.total !== null ? dasTotal - oficial.total : null;
  const totalDivergente = difTotal !== null && Math.abs(difTotal) > TOLERANCIA_TOTAL;
  if (totalDivergente) divergencias++;
  linhas.push({
    tributo: "total",
    rotulo: "Total do DAS",
    simulador: dasTotal,
    oficial: oficial.total,
    diferenca: difTotal,
    diferencaPct:
      oficial.total !== null && oficial.total !== 0 ? (dasTotal - oficial.total) / oficial.total : null,
    divergente: totalDivergente,
  });

  let veredito: string;
  if (difTotal === null) {
    veredito = "Sem total oficial para comparar.";
  } else if (!totalDivergente && divergencias === 0) {
    veredito =
      diferencaAbsoluta > TOLERANCIA_TOTAL
        ? "Confere: o total do DAS bate com o da Receita; as diferenças de centavos por tributo são o arredondamento do próprio PGDAS-D."
        : "Confere: o simulador reproduziu o cálculo da Receita centavo a centavo.";
  } else if (!totalDivergente) {
    veredito = `O total bate, mas ${divergencias} tributo(s) estão repartidos de forma diferente.`;
  } else {
    const sinal = difTotal > 0 ? "a mais" : "a menos";
    veredito = `Divergência de ${Math.abs(difTotal).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })} ${sinal} que a Receita.`;
  }

  return { fonte: oficial.fonte, linhas, diferencaAbsoluta, divergencias, veredito, alertas };
}

// ------------------------------------------------------------- Ponte local
/** Lê um pacote de um arquivo escolhido pelo contador. */
export async function lerPacoteDeArquivo(arquivo: File): Promise<PacoteSimulador> {
  const texto = await arquivo.text();
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new ErroPacote(`${arquivo.name} não é um JSON válido.`);
  }
  return validarPacote(bruto);
}

async function buscarJson(url: string, timeoutMs = NO_SERVIDOR ? 20000 : 4000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (r.status === 401 && NO_SERVIDOR) {
      throw new ErroPacote("Sua sessão expirou. Entre de novo no sistema e volte ao simulador.");
    }
    if (r.status === 404 && NO_SERVIDOR) {
      throw new ErroPacote("Ainda não há pacote dessa empresa no sistema.");
    }
    if (!r.ok) {
      throw new ErroPacote(`A ponte respondeu ${r.status} em ${url}.`);
    }
    return await r.json();
  } catch (e) {
    if (e instanceof ErroPacote) throw e;
    if (NO_SERVIDOR) throw new ErroPacote("O sistema não respondeu. Confira a internet e tente de novo.");
    throw new ErroPacote(
      `Não foi possível falar com a ponte em ${url}. Rode 'python ponte_simulador.py servir' na máquina do escritório.`
    );
  } finally {
    clearTimeout(timer);
  }
}

/** Lista os pacotes disponíveis na ponte local. */
export async function listarPacotesDaPonte(base = PONTE_URL_PADRAO): Promise<ResumoPacote[]> {
  const r = (await buscarJson(`${base}/api/simulador`)) as { pacotes?: ResumoPacote[] };
  return Array.isArray(r?.pacotes) ? r.pacotes : [];
}

/** Busca um pacote na ponte local (PA opcional: AAAAMM ou AAAA-MM). */
export async function buscarPacoteNaPonte(
  cnpj: string,
  pa?: string,
  base = PONTE_URL_PADRAO
): Promise<PacoteSimulador> {
  const limpo = cnpj.replace(/[^A-Za-z0-9]/g, "");
  const sufixo = pa ? `/${pa.replace("-", "")}` : "";
  return validarPacote(await buscarJson(`${base}/api/simulador/${limpo}${sufixo}`));
}
