import { useState, useMemo } from "react";
import {
  calcularReformaHibrido,
  b2bMinimoParaCompensar,
  insumosMinimosParaCompensar,
  tabelaSensibilidade,
  parametrosReformaPadrao,
  type Anexo,
  type EntradaReforma,
  type ParametrosReforma,
  type ResultadoReforma,
  type PontoEquilibrio,
  type LinhaSensibilidade,
} from "../lib/calculosReformaHibrido";
import {
  carregarParametrosReforma,
  salvarParametrosReforma,
  restaurarParametrosReformaPadrao,
} from "../lib/parametrosReforma";

export interface StateReforma {
  comprasInsumosMes: number;
  /** 0..1 */
  percentualB2B: number;
  /** 0..1 */
  redutorSetorial: number;
}

export const initialStateReforma: StateReforma = {
  comprasInsumosMes: 0,
  percentualB2B: 0,
  redutorSetorial: 0,
};

/**
 * Anexo, RBT12 e faturamento do mês vêm do simulador principal — o usuário
 * não redigita nada disso na aba da Reforma.
 */
export function useReformaHibrido(anexo: Anexo, rbt12Considerado: number, faturamentoMes: number) {
  const [stateReforma, setStateReforma] = useState<StateReforma>(initialStateReforma);
  const [parametros, setParametros] = useState<ParametrosReforma>(() => {
    try {
      return carregarParametrosReforma();
    } catch {
      return parametrosReformaPadrao;
    }
  });

  const entrada: EntradaReforma = useMemo(
    () => ({
      anexo,
      rbt12: rbt12Considerado,
      faturamentoMes,
      comprasInsumosMes: stateReforma.comprasInsumosMes,
      percentualB2B: stateReforma.percentualB2B,
      redutorSetorial: stateReforma.redutorSetorial,
    }),
    [anexo, rbt12Considerado, faturamentoMes, stateReforma]
  );

  const resultado: ResultadoReforma = useMemo(
    () => calcularReformaHibrido(entrada, parametros),
    [entrada, parametros]
  );

  const pontoB2B: PontoEquilibrio = useMemo(
    () => b2bMinimoParaCompensar(entrada, parametros),
    [entrada, parametros]
  );

  const pontoInsumos: PontoEquilibrio = useMemo(
    () => insumosMinimosParaCompensar(entrada, parametros),
    [entrada, parametros]
  );

  const sensibilidade: LinhaSensibilidade[] = useMemo(
    () => tabelaSensibilidade(entrada, parametros),
    [entrada, parametros]
  );

  function updateReforma<K extends keyof StateReforma>(key: K, value: StateReforma[K]) {
    setStateReforma((prev) => ({ ...prev, [key]: value }));
  }

  /** Compatibilidade: simulações salvas antes deste módulo não têm o campo. */
  function carregarEstadoReforma(novo?: Partial<StateReforma>) {
    setStateReforma({ ...initialStateReforma, ...(novo ?? {}) });
  }

  function persistir(novos: ParametrosReforma) {
    setParametros(novos);
    try {
      salvarParametrosReforma(novos);
    } catch {
      /* storage indisponível — mantém a edição apenas em memória */
    }
  }

  function updateParametro<K extends keyof ParametrosReforma>(key: K, value: ParametrosReforma[K]) {
    persistir({ ...parametros, [key]: value });
  }

  function updateFracaoAnexo(anexoAlvo: Anexo, value: number) {
    persistir({
      ...parametros,
      fracaoIbsCbsNoDAS: { ...parametros.fracaoIbsCbsNoDAS, [anexoAlvo]: value },
    });
  }

  function restaurarParametros() {
    setParametros(restaurarParametrosReformaPadrao());
  }

  return {
    stateReforma,
    entrada,
    resultado,
    pontoB2B,
    pontoInsumos,
    sensibilidade,
    parametros,
    updateReforma,
    carregarEstadoReforma,
    updateParametro,
    updateFracaoAnexo,
    restaurarParametros,
  };
}
