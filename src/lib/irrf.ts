import parametrosJson from "../../parametros-irrf.json";

/**
 * IRRF mensal sobre rendimentos do trabalho (pro-labore), com a reducao da
 * Lei 15.270/2025. Usado pelos tres regimes: o imposto retido do socio nao
 * depende de como a empresa e tributada.
 */

interface FaixaIRRF {
  /** Limite superior da faixa; null = sem limite. */
  ate: number | null;
  aliquota: number;
  parcelaDeduzir: number;
}

export interface ParametrosIRRF {
  vigencia: string;
  fonte: string;
  tabelaMensal: FaixaIRRF[];
  deducaoPorDependente: number;
  descontoSimplificadoMensal: number;
  reducaoMensal: {
    limiteIsencaoTotal: number;
    reducaoMaximaAteLimite: number;
    limiteReducaoParcial: number;
    constanteReducaoParcial: number;
    fatorReducaoParcial: number;
  };
  observacoes: string[];
}

export const parametrosIRRF = parametrosJson as unknown as ParametrosIRRF;

export interface ResultadoIRRF {
  baseCalculo: number;
  /** Qual deducao foi aplicada: a legal (INSS + dependentes) ou o desconto simplificado. */
  deducaoAplicada: "legal" | "simplificado";
  valorDeducao: number;
  aliquotaFaixa: number;
  impostoTabela: number;
  reducao: number;
  irrf: number;
}

function arredondarCentavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Reducao mensal da Lei 15.270/2025, sobre o rendimento tributavel bruto. */
export function calcularReducaoMensal(rendimento: number): number {
  const r = parametrosIRRF.reducaoMensal;
  if (rendimento <= 0) return 0;
  if (rendimento <= r.limiteIsencaoTotal) return r.reducaoMaximaAteLimite;
  if (rendimento <= r.limiteReducaoParcial) {
    return Math.max(0, r.constanteReducaoParcial - r.fatorReducaoParcial * rendimento);
  }
  return 0;
}

function impostoPelaTabela(base: number): { imposto: number; aliquota: number } {
  if (base <= 0) return { imposto: 0, aliquota: 0 };
  const faixa =
    parametrosIRRF.tabelaMensal.find((f) => f.ate === null || base <= f.ate) ??
    parametrosIRRF.tabelaMensal[parametrosIRRF.tabelaMensal.length - 1];
  return {
    imposto: Math.max(0, base * faixa.aliquota - faixa.parcelaDeduzir),
    aliquota: faixa.aliquota,
  };
}

/**
 * IRRF do mes sobre um rendimento do trabalho.
 *
 * @param rendimento valor bruto do pro-labore no mes
 * @param inssRetido INSS descontado do proprio socio (deducao legal)
 * @param dependentes quantidade de dependentes declarados
 */
export function calcularIRRFMensal(
  rendimento: number,
  inssRetido: number,
  dependentes = 0
): ResultadoIRRF {
  const bruto = Number.isFinite(rendimento) && rendimento > 0 ? rendimento : 0;
  if (bruto === 0) {
    return {
      baseCalculo: 0,
      deducaoAplicada: "legal",
      valorDeducao: 0,
      aliquotaFaixa: 0,
      impostoTabela: 0,
      reducao: 0,
      irrf: 0,
    };
  }

  // Aplica a deducao mais favoravel: legal ou desconto simplificado.
  const deducaoLegal =
    Math.max(0, inssRetido) + Math.max(0, Math.floor(dependentes)) * parametrosIRRF.deducaoPorDependente;
  const usaSimplificado = parametrosIRRF.descontoSimplificadoMensal > deducaoLegal;
  const valorDeducao = usaSimplificado ? parametrosIRRF.descontoSimplificadoMensal : deducaoLegal;

  const baseCalculo = Math.max(0, bruto - valorDeducao);
  const { imposto, aliquota } = impostoPelaTabela(baseCalculo);
  const reducao = Math.min(calcularReducaoMensal(bruto), imposto);

  return {
    baseCalculo,
    deducaoAplicada: usaSimplificado ? "simplificado" : "legal",
    valorDeducao,
    aliquotaFaixa: aliquota,
    impostoTabela: imposto,
    reducao,
    irrf: arredondarCentavos(imposto - reducao),
  };
}
