import { useState, useMemo } from "react";
import { calcularLucroReal, type ResultadoLucroReal } from "../lib/calculosLucroReal";
import {
  atividadeIncideICMS,
  atividadeIncideISS,
  type ResultadoLucroPresumido,
} from "../lib/calculosLucroPresumido";
import type { StateLP } from "./useSimuladorLP";
import type { SimuladorState } from "./useSimulador";

export interface StateLR {
  despesasDedutiveisMes: number;
}

const initialStateLR: StateLR = {
  despesasDedutiveisMes: 0,
};

/**
 * O Lucro Real reaproveita o faturamento do mes (bloco 3), a atividade e as
 * aliquotas de ICMS/ISS do bloco do Lucro Presumido e os encargos de folha ja apurados
 * para o Lucro Presumido — identicos neste regime, pois fora do Simples a CPP
 * patronal, o RAT e as Outras Entidades incidem sempre.
 */
export function useSimuladorLR(
  simState: SimuladorState,
  stateLP: StateLP,
  resultadoLP: ResultadoLucroPresumido
) {
  const [stateLR, setStateLR] = useState<StateLR>(initialStateLR);

  const resultadoLR: ResultadoLucroReal = useMemo(() => {
    return calcularLucroReal({
      faturamentoMes: simState.faturamentoMes,
      despesasDedutiveis: stateLR.despesasDedutiveisMes,
      incideICMS: atividadeIncideICMS(stateLP.atividade),
      aliquotaICMSPct: stateLP.aliquotaICMSPct,
      incideISS: atividadeIncideISS(stateLP.atividade),
      aliquotaISSPct: stateLP.aliquotaISSPct,
      cppPatronalProLabore: resultadoLP.cppPatronalProLabore,
      prolaboreLiquido: resultadoLP.prolaboreLiquido,
      fgts: resultadoLP.fgts,
      cppPatronalFolha: resultadoLP.cppPatronalFolha,
      ratOutrasEntidades: resultadoLP.ratOutrasEntidades,
      totalEncargosFunc: resultadoLP.totalEncargosFunc,
    });
  }, [simState.faturamentoMes, stateLR, stateLP, resultadoLP]);

  function updateLR<K extends keyof StateLR>(key: K, value: StateLR[K]) {
    setStateLR((prev) => ({ ...prev, [key]: value }));
  }

  /** Registros salvos antes deste modulo nao possuem o campo: volta ao padrao. */
  function carregarEstadoLR(novo?: Partial<StateLR>) {
    setStateLR({ ...initialStateLR, ...(novo ?? {}) });
  }

  return { stateLR, resultadoLR, updateLR, carregarEstadoLR };
}
