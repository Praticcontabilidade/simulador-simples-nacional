import type { Anexo } from "./calculos";

/**
 * Parser do texto extraído do PDF da declaração PGDAS-D (Programa Gerador do
 * Documento de Arrecadação do Simples Nacional - Declaratório).
 * Calibrado no layout oficial da Receita Federal.
 */

export interface DadosPGDAS {
  nomeEmpresa: string | null;
  cnpj: string | null;
  /** yyyy-MM (data de abertura no CNPJ) */
  dataInicio: string | null;
  /** yyyy-MM (período de apuração) */
  mesReferencia: string | null;
  /** Receita Bruta do PA (RPA) - mercado interno + externo */
  faturamentoMes: number | null;
  /**
   * Os 12 meses anteriores ao PA, do mais antigo ao mais recente
   * (mesma ordem dos inputs da Seção 2). null nas posições não encontradas.
   */
  faturamento12Meses: (number | null)[];
  anexo: Anexo | null;
  /** true = declaração indica retenção/substituição tributária de ISS */
  substituicaoIcmsIss: boolean | null;
  /** Campos que não puderam ser lidos */
  avisos: string[];
}

export function parseMoedaBR(valor: string): number {
  return parseFloat(valor.replace(/\./g, "").replace(",", ".")) || 0;
}

export function parsePGDAS(texto: string): DadosPGDAS {
  const avisos: string[] = [];
  // Normaliza espaços para os regex funcionarem sobre o texto extraído
  const t = texto.replace(/\s+/g, " ");

  // Nome empresarial: entre "Nome empresarial:" e "Data de abertura"
  const nomeMatch = t.match(/Nome\s+empresarial:\s*(.*?)\s*Data\s+de\s+abertura/i);
  const nomeEmpresa = nomeMatch ? nomeMatch[1].trim() : null;
  if (!nomeEmpresa) avisos.push("Nome empresarial não encontrado.");

  const cnpjMatch = t.match(/CNPJ\s+Matriz:\s*([\d./-]+)/i);
  const cnpj = cnpjMatch ? cnpjMatch[1] : null;

  // Data de abertura: dd/mm/yyyy -> yyyy-MM
  const aberturaMatch = t.match(/abertura\s+no\s+CNPJ:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const dataInicio = aberturaMatch ? `${aberturaMatch[3]}-${aberturaMatch[2]}` : null;
  if (!dataInicio) avisos.push("Data de abertura não encontrada.");

  // Período de apuração: "01/05/2026 a 31/05/2026" -> 2026-05
  const paMatch = t.match(/Apura[çc][ãa]o:\s*(\d{2})\/(\d{2})\/(\d{4})\s+a\s+\d{2}\/\d{2}\/\d{4}/i);
  const mesReferencia = paMatch ? `${paMatch[3]}-${paMatch[2]}` : null;
  if (!mesReferencia) avisos.push("Período de apuração não encontrado.");

  // Receita Bruta do PA (RPA): primeiro valor após "(RPA)"
  const rpaMatch = t.match(/\(RPA\)[^\d]*?([\d.]+,\d{2})/);
  const faturamentoMes = rpaMatch ? parseMoedaBR(rpaMatch[1]) : null;
  if (faturamentoMes === null) avisos.push("Receita do período (RPA) não encontrada.");

  // Receitas brutas anteriores - Mercado Interno (seção 2.2.1)
  // Pares MM/YYYY valor, entre "Mercado Interno" e "Mercado Externo"
  const faturamento12Meses: (number | null)[] = Array(12).fill(null);
  const internoIdx = t.search(/2\.2\.1\)?\s*Mercado\s+Interno/i);
  const externoIdx = t.search(/2\.2\.2\)?\s*Mercado\s+Externo/i);
  if (internoIdx >= 0 && mesReferencia) {
    const secao = externoIdx > internoIdx ? t.slice(internoIdx, externoIdx) : t.slice(internoIdx);
    const mapa = new Map<string, number>();
    for (const m of secao.matchAll(/(\d{2})\/(\d{4})\s+([\d.]+,\d{2})/g)) {
      mapa.set(`${m[2]}-${m[1]}`, parseMoedaBR(m[3]));
    }
    // Preenche os 12 meses anteriores ao PA (índice 0 = ref-12 ... índice 11 = ref-1)
    const [anoRef, mesRef] = mesReferencia.split("-").map(Number);
    let faltando = 0;
    for (let i = 0; i < 12; i++) {
      const d = new Date(anoRef, mesRef - 1 - 12 + i, 1);
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const valor = mapa.get(chave);
      if (valor !== undefined) {
        faturamento12Meses[i] = valor;
      } else {
        faltando++;
      }
    }
    if (faltando > 0) {
      avisos.push(`${faltando} mês(es) do histórico não encontrado(s) no PDF — confira a Seção 2.`);
    }
  } else {
    avisos.push("Tabela de receitas anteriores (2.2.1) não encontrada.");
  }

  // Anexo (ex: "tributados pelo Anexo III")
  const anexoMatch = t.match(/pelo\s+Anexo\s+(IV|V|III|II|I)\b/i);
  const anexo = anexoMatch ? (anexoMatch[1].toUpperCase() as Anexo) : null;
  if (!anexo) avisos.push("Anexo não identificado — selecione manualmente.");

  // Retenção/substituição tributária de ISS
  let substituicaoIcmsIss: boolean | null = null;
  if (/com\s+reten[çc][ãa]o\/substitui[çc][ãa]o\s+tribut[áa]ria/i.test(t)) {
    substituicaoIcmsIss = true;
  } else if (/sem\s+reten[çc][ãa]o\/substitui[çc][ãa]o\s+tribut[áa]ria/i.test(t)) {
    substituicaoIcmsIss = false;
  }

  return {
    nomeEmpresa,
    cnpj,
    dataInicio,
    mesReferencia,
    faturamentoMes,
    faturamento12Meses,
    anexo,
    substituicaoIcmsIss,
    avisos,
  };
}
