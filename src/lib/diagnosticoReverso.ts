import {
  getTabelaAnexo,
  identificarFaixa,
  calcularAliquotaEfetiva,
  verificarLimites,
  LIMITE_SIMPLES,
  type Anexo,
  type FaixaTabela,
  type AlertaLimite,
} from "./calculos";

/**
 * Diagnóstico reverso do Simples Nacional: a partir do valor de uma guia
 * (DAS) já paga, estima em qual faixa/RBT12 a empresa está.
 */

export type SituacaoEmpresa = "nova" | "estabelecida";
export type ModoEntrada = "A" | "B";

export interface InputDiagnostico {
  anexo: Anexo;
  situacao: SituacaoEmpresa;
  modo: ModoEntrada;
  dasValor: number;
  /** Obrigatório apenas no Modo B */
  faturamentoMes?: number;
}

export type PremissaDiagnostico = "estavel" | "informado" | "proporcionalizada";

export interface ResultadoDiagnostico {
  sucesso: boolean;
  mensagemErro?: string;
  faixaIdentificada: FaixaTabela | null;
  rbt12Estimado: number | null;
  /** true quando, no Modo B, a guia caiu na faixa 1 (alíquota efetiva == nominal
   * independente do RBT12) — nesse caso o RBT12 exato não é determinável. */
  rbt12IndeterminadoNaFaixa1: boolean;
  aliquotaEfetiva: number | null;
  /** Faturamento mensal estimado — preenchido no Modo A (premissa de faturamento estável) */
  faturamentoMesEstimado: number | null;
  /** Distância de RBT12 até o limite superior da faixa atual (null se faixa 6 ou indeterminado) */
  distanciaProximaFaixa: number | null;
  premissa: PremissaDiagnostico;
  alertaLimite: AlertaLimite | null;
  /**
   * Preenchido quando mais de uma faixa é matematicamente compatível com a
   * guia informada — situação real que ocorre perto do sublimite de R$ 3,6
   * milhões, pois a partir da Faixa 6 o ICMS/ISS passa a ser recolhido fora
   * do DAS, alterando a base de cálculo e "confundindo" a alíquota efetiva
   * com a da Faixa 5. O resultado principal usa a faixa mais baixa (mais
   * comum); este aviso comunica a alternativa.
   */
  avisoAmbiguidade?: string;
}

const EPS_RBT12 = 1; // tolerância de R$1 para comparações de limite de faixa (arredondamento)
const TOLERANCIA_ALIQUOTA = 0.001; // 0,1 ponto percentual — tolerância para identificar a faixa 1

function erroResultado(mensagem: string): ResultadoDiagnostico {
  return {
    sucesso: false,
    mensagemErro: mensagem,
    faixaIdentificada: null,
    rbt12Estimado: null,
    rbt12IndeterminadoNaFaixa1: false,
    aliquotaEfetiva: null,
    faturamentoMesEstimado: null,
    distanciaProximaFaixa: null,
    premissa: "estavel",
    alertaLimite: null,
  };
}

function dentroDaFaixa(rbt12: number, faixa: FaixaTabela): boolean {
  return rbt12 >= faixa.de - EPS_RBT12 && rbt12 <= faixa.ate + EPS_RBT12;
}

function distanciaAteProximaFaixa(rbt12: number, faixa: FaixaTabela): number | null {
  if (faixa.faixa >= 6) return null;
  return Math.max(0, faixa.ate - rbt12);
}

/**
 * Modo A — só o valor da guia é conhecido; assume faturamento mensal estável.
 * DAS = faturamentoMes * aliqNominal(f) - PD(f)/12
 * => faturamentoMes = (DAS + PD(f)/12) / aliqNominal(f)
 * => RBT12_cand = 12 * faturamentoMes
 * Também é a fórmula usada para empresas novas (<12 meses), pois RBT12 = 12x o
 * único mês conhecido é exatamente a proporcionalização do Art. 18, §2º-A.
 */
interface CandidatoA {
  faixa: FaixaTabela;
  faturamentoMes: number;
  rbt12: number;
}

function buscarCandidatosModoA(anexo: Anexo, dasValor: number): CandidatoA[] {
  const tabela = getTabelaAnexo(anexo);
  const candidatos: CandidatoA[] = [];
  for (const faixa of tabela) {
    if (faixa.aliquotaNominal <= 0) continue;
    const faturamentoMesCand = (dasValor + faixa.parcelaDeduzir / 12) / faixa.aliquotaNominal;
    if (faturamentoMesCand <= 0) continue;
    const rbt12Cand = 12 * faturamentoMesCand;
    if (dentroDaFaixa(rbt12Cand, faixa)) {
      candidatos.push({ faixa, faturamentoMes: faturamentoMesCand, rbt12: rbt12Cand });
    }
  }
  return candidatos;
}

/**
 * Modo B + empresa estabelecida — guia e faturamento do mês conhecidos, RBT12
 * real (não assumido proporcional). Resolve a alíquota efetiva diretamente e
 * inverte a fórmula por faixa: RBT12_cand = PD(f) / (aliqNominal(f) - aliqEfetiva).
 * A faixa 1 (PD=0) é indeterminada: aliqEfetiva == aliqNominal(1) para
 * qualquer RBT12 dentro da faixa, então só se confirma a faixa, não o RBT12.
 */
interface CandidatoB {
  faixa: FaixaTabela;
  rbt12: number;
}

function buscarCandidatosModoBEstabelecida(
  anexo: Anexo,
  aliqEfetiva: number
): CandidatoB[] {
  const tabela = getTabelaAnexo(anexo);
  const candidatos: CandidatoB[] = [];
  for (const faixa of tabela.slice(1)) {
    const denom = faixa.aliquotaNominal - aliqEfetiva;
    if (Math.abs(denom) < 1e-9) continue; // divisão por zero — sem solução nessa faixa
    const rbt12Cand = faixa.parcelaDeduzir / denom;
    if (rbt12Cand <= 0) continue;
    if (dentroDaFaixa(rbt12Cand, faixa)) {
      candidatos.push({ faixa, rbt12: rbt12Cand });
    }
  }
  return candidatos;
}

const MENSAGEM_AMBIGUIDADE_SUBLIMITE =
  "Atenção: este valor de guia também é matematicamente compatível com uma faixa mais alta. " +
  "Isso ocorre porque, a partir da Faixa 6, o ICMS/ISS passa a ser recolhido FORA do DAS " +
  "(sublimite de R$ 3,6 milhões), o que reduz o valor da guia para a mesma faixa de faturamento. " +
  "Confirme se a empresa já ultrapassou o sublimite de R$ 3,6 milhões para descartar essa hipótese.";

/** Verifica, usando a faixa mais alta da tabela, se os valores informados implicam um RBT12 acima do teto do Simples. */
function excedeuTetoSimples(
  anexo: Anexo,
  modo: ModoEntrada,
  dasValor: number,
  faturamentoMes: number | undefined
): boolean {
  const tabela = getTabelaAnexo(anexo);
  const faixaTopo = tabela[tabela.length - 1];
  if (modo === "A") {
    const faturamentoMesCand = (dasValor + faixaTopo.parcelaDeduzir / 12) / faixaTopo.aliquotaNominal;
    return 12 * faturamentoMesCand > LIMITE_SIMPLES;
  }
  if (!faturamentoMes || faturamentoMes <= 0) return false;
  const aliqEfetiva = dasValor / faturamentoMes;
  const denom = faixaTopo.aliquotaNominal - aliqEfetiva;
  if (denom <= 0) return true; // alíquota implícita maior que a máxima da tabela — fora do Simples
  const rbt12Cand = faixaTopo.parcelaDeduzir / denom;
  return rbt12Cand > LIMITE_SIMPLES;
}

export function diagnosticarReverso(input: InputDiagnostico): ResultadoDiagnostico {
  const { anexo, situacao, modo } = input;
  const dasValor = input.dasValor;
  const faturamentoMes = input.faturamentoMes ?? 0;

  if (!dasValor || dasValor <= 0) {
    return erroResultado("Informe o valor da guia (DAS) para continuar.");
  }
  if (modo === "B" && faturamentoMes <= 0) {
    return erroResultado("Informe o faturamento do mês — obrigatório no Modo B.");
  }
  if (modo === "B" && dasValor > faturamentoMes) {
    return erroResultado("O valor da guia não pode ser maior que o faturamento do mês informado.");
  }

  // Empresa nova + Modo B: o único mês conhecido já define o RBT12 diretamente
  // (RBT12 = 12 × faturamentoMes), sem precisar buscar por faixas.
  if (situacao === "nova" && modo === "B") {
    const rbt12 = 12 * faturamentoMes;
    if (rbt12 > LIMITE_SIMPLES) {
      return erroResultado(
        "O RBT12 estimado ultrapassa R$ 4,8 milhões — fora do limite do Simples Nacional. Verifique os valores informados."
      );
    }
    const faixa = identificarFaixa(rbt12, anexo);
    if (!faixa) return erroResultado("Não foi possível identificar a faixa — verifique os valores informados.");
    return {
      sucesso: true,
      faixaIdentificada: faixa,
      rbt12Estimado: rbt12,
      rbt12IndeterminadoNaFaixa1: false,
      aliquotaEfetiva: calcularAliquotaEfetiva(rbt12, faixa),
      faturamentoMesEstimado: faturamentoMes,
      distanciaProximaFaixa: distanciaAteProximaFaixa(rbt12, faixa),
      premissa: "proporcionalizada",
      alertaLimite: verificarLimites(rbt12),
    };
  }

  if (modo === "A") {
    const candidatos = buscarCandidatosModoA(anexo, dasValor);
    if (candidatos.length === 0) {
      if (excedeuTetoSimples(anexo, "A", dasValor, undefined)) {
        return erroResultado(
          "O valor da guia informado implica um RBT12 acima de R$ 4,8 milhões — fora do limite do Simples Nacional."
        );
      }
      return erroResultado("Não foi possível identificar a faixa — verifique os valores informados.");
    }
    const { faixa, faturamentoMes: fatEstimado, rbt12 } = candidatos[0];
    return {
      sucesso: true,
      faixaIdentificada: faixa,
      rbt12Estimado: rbt12,
      rbt12IndeterminadoNaFaixa1: false,
      aliquotaEfetiva: calcularAliquotaEfetiva(rbt12, faixa),
      faturamentoMesEstimado: fatEstimado,
      distanciaProximaFaixa: distanciaAteProximaFaixa(rbt12, faixa),
      premissa: situacao === "nova" ? "proporcionalizada" : "estavel",
      alertaLimite: verificarLimites(rbt12),
      avisoAmbiguidade: candidatos.length > 1 ? MENSAGEM_AMBIGUIDADE_SUBLIMITE : undefined,
    };
  }

  // Modo B + empresa estabelecida
  const aliqEfetiva = dasValor / faturamentoMes;
  const tabela = getTabelaAnexo(anexo);
  const faixa1 = tabela[0];

  if (Math.abs(aliqEfetiva - faixa1.aliquotaNominal) <= TOLERANCIA_ALIQUOTA) {
    return {
      sucesso: true,
      faixaIdentificada: faixa1,
      rbt12Estimado: null,
      rbt12IndeterminadoNaFaixa1: true,
      aliquotaEfetiva: aliqEfetiva,
      faturamentoMesEstimado: null,
      distanciaProximaFaixa: null,
      premissa: "informado",
      alertaLimite: null,
    };
  }

  const candidatosB = buscarCandidatosModoBEstabelecida(anexo, aliqEfetiva);
  if (candidatosB.length === 0) {
    if (excedeuTetoSimples(anexo, "B", dasValor, faturamentoMes)) {
      return erroResultado(
        "O valor da guia informado implica um RBT12 acima de R$ 4,8 milhões — fora do limite do Simples Nacional."
      );
    }
    return erroResultado("Não foi possível identificar a faixa — verifique os valores informados.");
  }

  const { faixa: faixaB, rbt12 } = candidatosB[0];
  return {
    sucesso: true,
    faixaIdentificada: faixaB,
    rbt12Estimado: rbt12,
    rbt12IndeterminadoNaFaixa1: false,
    aliquotaEfetiva: aliqEfetiva,
    faturamentoMesEstimado: null,
    distanciaProximaFaixa: distanciaAteProximaFaixa(rbt12, faixaB),
    premissa: "informado",
    alertaLimite: verificarLimites(rbt12),
    avisoAmbiguidade: candidatosB.length > 1 ? MENSAGEM_AMBIGUIDADE_SUBLIMITE : undefined,
  };
}
