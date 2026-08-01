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
  /**
   * true quando a alíquota efetiva informada não bateu EXATAMENTE com
   * nenhuma faixa, mas ficou próxima o suficiente de uma delas (dentro da
   * tolerância) para ser usada como estimativa — comum com guias reais
   * (arredondamentos, pequenas diferenças de centavos).
   */
  aproximado?: boolean;
}

const EPS_RBT12 = 1; // tolerância de R$1 para comparações de limite de faixa (arredondamento) — usado no Modo A
const TOLERANCIA_ALIQUOTA = 0.001; // 0,1 ponto percentual — tolerância para identificar a faixa 1
/** Tolerância (em pontos percentuais de alíquota) para casar a alíquota efetiva de uma guia
 * real com o intervalo oficial de uma faixa, absorvendo pequenos desvios de arredondamento. */
const TOLERANCIA_ALIQ_MATCH = 0.0015;
/** Além desta distância (em pontos percentuais) da faixa mais próxima, os valores são
 * considerados realmente incompatíveis (não apenas arredondamento). */
const LIMITE_DISTANCIA_RAZOAVEL = 0.03;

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
 * real (não assumido proporcional).
 *
 * Em vez de inverter a fórmula por faixa (RBT12_cand = PD/(aliqNominal-aliqEf),
 * que é numericamente instável perto de aliqNominal≈aliqEf e frágil a qualquer
 * ruído nos dados reais — arredondamentos, centavos), pré-calculamos o
 * INTERVALO de alíquota efetiva possível dentro de cada faixa
 * ([aliqEfetiva(de), aliqEfetiva(ate)], sempre crescente) e verificamos em
 * qual intervalo a alíquota efetiva da guia se encaixa. Isso é matematicamente
 * equivalente, mas a tolerância fica expressa em pontos percentuais de
 * alíquota — muito mais fácil de calibrar de forma robusta do que em reais
 * de RBT12 (onde um desvio minúsculo na alíquota vira uma diferença de
 * milhares de reais quando invertido perto do denominador ~0).
 *
 * A faixa 1 (PD=0) é indeterminada: aliqEfetiva == aliqNominal(1) para
 * qualquer RBT12 dentro da faixa, então só se confirma a faixa, não o RBT12
 * — tratada à parte, antes desta busca.
 */
interface IntervaloFaixa {
  faixa: FaixaTabela;
  aliqMin: number;
  aliqMax: number;
}

function calcularIntervalosAliqEfetiva(anexo: Anexo): IntervaloFaixa[] {
  const tabela = getTabelaAnexo(anexo);
  return tabela.map((faixa) => {
    if (faixa.parcelaDeduzir === 0) {
      // Alíquota constante em toda a faixa (ex: faixa 1)
      return { faixa, aliqMin: faixa.aliquotaNominal, aliqMax: faixa.aliquotaNominal };
    }
    return {
      faixa,
      aliqMin: calcularAliquotaEfetiva(faixa.de, faixa),
      aliqMax: calcularAliquotaEfetiva(faixa.ate, faixa),
    };
  });
}

function faixasCompativeis(intervalos: IntervaloFaixa[], aliqEfetiva: number): IntervaloFaixa[] {
  return intervalos.filter(
    (i) => aliqEfetiva >= i.aliqMin - TOLERANCIA_ALIQ_MATCH && aliqEfetiva <= i.aliqMax + TOLERANCIA_ALIQ_MATCH
  );
}

function distanciaAoIntervalo(i: IntervaloFaixa, aliqEfetiva: number): number {
  if (aliqEfetiva < i.aliqMin) return i.aliqMin - aliqEfetiva;
  if (aliqEfetiva > i.aliqMax) return aliqEfetiva - i.aliqMax;
  return 0;
}

function faixaMaisProxima(intervalos: IntervaloFaixa[], aliqEfetiva: number): { intervalo: IntervaloFaixa; distancia: number } {
  let melhor = intervalos[0];
  let menorDist = Infinity;
  for (const i of intervalos) {
    const dist = distanciaAoIntervalo(i, aliqEfetiva);
    if (dist < menorDist) {
      menorDist = dist;
      melhor = i;
    }
  }
  return { intervalo: melhor, distancia: menorDist };
}

/** Estima RBT12 dentro da faixa a partir da alíquota efetiva, com o resultado
 * limitado (clamp) aos próprios limites oficiais da faixa — importante para
 * o caso "aproximado", onde a alíquota informada pode estar levemente fora
 * do intervalo exato da faixa. */
function estimarRBT12NaFaixa(faixa: FaixaTabela, aliqEfetiva: number): number {
  const denom = faixa.aliquotaNominal - aliqEfetiva;
  if (Math.abs(denom) < 1e-9) return faixa.ate; // evita divisão por ~0
  const rbt12 = faixa.parcelaDeduzir / denom;
  if (!Number.isFinite(rbt12) || rbt12 <= 0) return faixa.de;
  return Math.min(Math.max(rbt12, faixa.de), faixa.ate);
}

const MENSAGEM_AMBIGUIDADE_SUBLIMITE =
  "Atenção: este valor de guia também é matematicamente compatível com uma faixa mais alta. " +
  "Isso ocorre porque, a partir da Faixa 6, o ICMS/ISS passa a ser recolhido FORA do DAS " +
  "(sublimite de R$ 3,6 milhões), o que reduz o valor da guia para a mesma faixa de faturamento. " +
  "Confirme se a empresa já ultrapassou o sublimite de R$ 3,6 milhões para descartar essa hipótese.";

/**
 * Modo A — verifica, usando a faixa mais alta da tabela, se o valor da guia
 * (assumindo faturamento estável) implica um RBT12 acima do teto do Simples.
 * (O Modo B faz essa verificação separadamente, comparando a alíquota efetiva
 * diretamente contra o máximo da faixa 6 — ver bloco Modo B em diagnosticarReverso.)
 */
function excedeuTetoSimplesModoA(anexo: Anexo, dasValor: number): boolean {
  const tabela = getTabelaAnexo(anexo);
  const faixaTopo = tabela[tabela.length - 1];
  const faturamentoMesCand = (dasValor + faixaTopo.parcelaDeduzir / 12) / faixaTopo.aliquotaNominal;
  return 12 * faturamentoMesCand > LIMITE_SIMPLES;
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
      if (excedeuTetoSimplesModoA(anexo, dasValor)) {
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

  // Busca nas faixas 2..6 usando o intervalo de alíquota efetiva de cada uma
  // (mais robusto a pequenos desvios de arredondamento do que inverter a
  // fórmula e comparar RBT12 diretamente — ver comentário em calcularIntervalosAliqEfetiva).
  const intervalosSuperiores = calcularIntervalosAliqEfetiva(anexo).slice(1);
  const compativeis = faixasCompativeis(intervalosSuperiores, aliqEfetiva);

  let escolhido: IntervaloFaixa;
  let aproximado = false;

  if (compativeis.length > 0) {
    escolhido = compativeis[0];
  } else {
    const { intervalo, distancia } = faixaMaisProxima(intervalosSuperiores, aliqEfetiva);
    if (distancia > LIMITE_DISTANCIA_RAZOAVEL) {
      const topo = intervalosSuperiores[intervalosSuperiores.length - 1];
      if (aliqEfetiva > topo.aliqMax + TOLERANCIA_ALIQ_MATCH) {
        return erroResultado(
          "O valor da guia informado implica uma alíquota efetiva acima do máximo previsto para este anexo no Simples Nacional — fora do limite. Verifique os valores informados."
        );
      }
      return erroResultado("Não foi possível identificar a faixa — verifique os valores informados.");
    }
    escolhido = intervalo;
    aproximado = true;
  }

  const rbt12 = estimarRBT12NaFaixa(escolhido.faixa, aliqEfetiva);
  return {
    sucesso: true,
    faixaIdentificada: escolhido.faixa,
    rbt12Estimado: rbt12,
    rbt12IndeterminadoNaFaixa1: false,
    aliquotaEfetiva: aliqEfetiva,
    faturamentoMesEstimado: null,
    distanciaProximaFaixa: distanciaAteProximaFaixa(rbt12, escolhido.faixa),
    premissa: "informado",
    alertaLimite: verificarLimites(rbt12),
    avisoAmbiguidade: compativeis.length > 1 ? MENSAGEM_AMBIGUIDADE_SUBLIMITE : undefined,
    aproximado: aproximado || undefined,
  };
}
