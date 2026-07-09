import { parseMoedaBR } from "./importarPGDAS";

/**
 * Parser do texto extraído do PDF "Extrato Mensal" da folha de pagamento
 * do sistema Domínio. Calibrado no layout real do relatório.
 */

export interface DadosFolha {
  /** yyyy-MM (competência da folha) */
  competencia: string | null;
  /** Valor do pró-labore de cada sócio/contribuinte encontrado */
  socios: number[];
  /** Quantidade de funcionários (blocos "Empr.:") */
  qtdFuncionarios: number;
  /** Folha bruta (salário de contribuição dos empregados) */
  folhaPagamento: number | null;
  /** Valor do FGTS informado no extrato (referência p/ validação) */
  valorFGTS: number | null;
  avisos: string[];
}

export function parseFolha(texto: string): DadosFolha {
  const avisos: string[] = [];
  const t = texto.replace(/\s+/g, " ");

  // Competência: "Competência: 05/2026"
  const compMatch = t.match(/Compet[êe]ncia:\s*(\d{2})\/(\d{4})/i);
  const competencia = compMatch ? `${compMatch[2]}-${compMatch[1]}` : null;

  // Pró-labore por contribuinte: rubrica "100 PRO-LABORE a 5.815,04" nos
  // blocos individuais (antes do "Resumo por Rubrica", que repete a rubrica)
  const resumoIdx = t.search(/Resumo\s+por\s+Rubrica/i);
  const secaoIndividual = resumoIdx > 0 ? t.slice(0, resumoIdx) : t;
  const socios: number[] = [];
  for (const m of secaoIndividual.matchAll(/PRO-?LABORE\s+a?\s*([\d.]+,\d{2})/gi)) {
    socios.push(parseMoedaBR(m[1]));
  }
  if (socios.length === 0) {
    avisos.push("Nenhum pró-labore encontrado no extrato.");
  }

  // Funcionários: cada empregado tem um bloco iniciado por "Empr.:"
  const qtdFuncionarios = (t.match(/Empr\.:/g) ?? []).length;
  if (qtdFuncionarios === 0) {
    avisos.push("Nenhum funcionário encontrado no extrato.");
  }

  // Folha bruta: salário de contribuição dos empregados (base INSS/FGTS)
  const folhaMatch = t.match(/Sal[áa]rio\s+contribui[çc][ãa]o\s+empregados:\s*([\d.]+,\d{2})/i);
  let folhaPagamento = folhaMatch ? parseMoedaBR(folhaMatch[1]) : null;
  if (folhaPagamento === null) {
    // Fallback: base do FGTS (mesma base na folha mensal)
    const baseFgtsMatch = t.match(/Base\s+do\s+FGTS:\s*([\d.]+,\d{2})/i);
    folhaPagamento = baseFgtsMatch ? parseMoedaBR(baseFgtsMatch[1]) : null;
    if (folhaPagamento !== null) {
      avisos.push("Folha obtida pela Base do FGTS (salário de contribuição não encontrado).");
    }
  }
  if (folhaPagamento === null && qtdFuncionarios > 0) {
    avisos.push("Valor da folha não encontrado — preencha manualmente.");
  }

  const fgtsMatch = t.match(/Valor\s+do\s+FGTS:\s*([\d.]+,\d{2})/i);
  const valorFGTS = fgtsMatch ? parseMoedaBR(fgtsMatch[1]) : null;

  return { competencia, socios, qtdFuncionarios, folhaPagamento, valorFGTS, avisos };
}
