import { useState, useMemo } from "react";
import {
  calcularCreditos,
  creditaveisPadrao,
  CATEGORIAS_DESPESA,
  type RegimeAtual,
  type ResultadoCreditos,
} from "../lib/calculosCreditos";
import type { ParametrosReforma } from "../lib/calculosReformaHibrido";

export interface StateCreditos {
  regimeAtual: RegimeAtual;
  /** Despesa mensal por categoria, indexada pelo id da categoria. */
  despesas: Record<string, number>;
  /** Quais categorias geram credito hoje no Lucro Real — editavel pelo usuario. */
  creditaveisHoje: Record<string, boolean>;
}

const despesasZeradas = (): Record<string, number> =>
  Object.fromEntries(CATEGORIAS_DESPESA.map((c) => [c.id, 0]));

export const initialStateCreditos: StateCreditos = {
  regimeAtual: "simples",
  despesas: despesasZeradas(),
  creditaveisHoje: creditaveisPadrao(),
};

/**
 * As aliquotas de IBS/CBS chegam prontas do modulo da Reforma (mesma instancia
 * do hook useReformaHibrido usada pelo App): mudar o parametro la recalcula aqui.
 */
export function useSimuladorCreditos(parametros: ParametrosReforma) {
  const [stateCreditos, setStateCreditos] = useState<StateCreditos>(initialStateCreditos);

  const resultadoCreditos: ResultadoCreditos = useMemo(
    () =>
      calcularCreditos(
        stateCreditos.despesas,
        stateCreditos.regimeAtual,
        parametros,
        stateCreditos.creditaveisHoje
      ),
    [stateCreditos, parametros]
  );

  function updateRegimeCreditos(regimeAtual: RegimeAtual) {
    setStateCreditos((prev) => ({ ...prev, regimeAtual }));
  }

  function updateDespesa(idCategoria: string, valor: number) {
    setStateCreditos((prev) => ({
      ...prev,
      despesas: { ...prev.despesas, [idCategoria]: valor },
    }));
  }

  function updateCreditavel(idCategoria: string, creditavel: boolean) {
    setStateCreditos((prev) => ({
      ...prev,
      creditaveisHoje: { ...prev.creditaveisHoje, [idCategoria]: creditavel },
    }));
  }

  /** Marca ou desmarca todas as categorias de uma vez. */
  function marcarTodasCreditaveis(creditavel: boolean) {
    setStateCreditos((prev) => ({
      ...prev,
      creditaveisHoje: Object.fromEntries(
        CATEGORIAS_DESPESA.map((c) => [c.id, creditavel])
      ),
    }));
  }

  function restaurarCreditaveisPadrao() {
    setStateCreditos((prev) => ({ ...prev, creditaveisHoje: creditaveisPadrao() }));
  }

  /** Registros salvos antes deste modulo nao possuem o campo: volta ao padrao. */
  function carregarEstadoCreditos(novo?: Partial<StateCreditos>) {
    setStateCreditos({
      regimeAtual: novo?.regimeAtual ?? initialStateCreditos.regimeAtual,
      despesas: { ...despesasZeradas(), ...(novo?.despesas ?? {}) },
      creditaveisHoje: { ...creditaveisPadrao(), ...(novo?.creditaveisHoje ?? {}) },
    });
  }

  return {
    stateCreditos,
    resultadoCreditos,
    updateRegimeCreditos,
    updateDespesa,
    updateCreditavel,
    marcarTodasCreditaveis,
    restaurarCreditaveisPadrao,
    carregarEstadoCreditos,
  };
}
