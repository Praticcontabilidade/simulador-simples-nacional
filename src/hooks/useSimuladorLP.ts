import { useState, useMemo } from "react";
import { calcularLucroPresumido, type AtividadeLP, type ResultadoLucroPresumido } from "../lib/calculosLucroPresumido";
import { parametros } from "../lib/calculos";
import type { SimuladorState } from "./useSimulador";

export interface StateLP {
  atividade: AtividadeLP;
  aliquotaICMSPct: number;
  aliquotaISSPct: number;
}

const initialStateLP: StateLP = {
  atividade: "servicosGeral",
  aliquotaICMSPct: 0,
  aliquotaISSPct: 5, // padrão 5% para atividades de serviços (editável)
};

export function useSimuladorLP(simState: SimuladorState) {
  const [stateLP, setStateLP] = useState<StateLP>(initialStateLP);

  const resultadoLP: ResultadoLucroPresumido = useMemo(() => {
    return calcularLucroPresumido({
      faturamentoMes: simState.faturamentoMes,
      atividade: stateLP.atividade,
      aliquotaICMSPct: stateLP.aliquotaICMSPct,
      aliquotaISSPct: stateLP.aliquotaISSPct,
      pagaProLabore: simState.pagaProLabore,
      socios: simState.socios,
      temFuncionarios: simState.temFuncionarios,
      folhaPagamento: simState.folhaPagamento,
      salarioMinimo: parametros.salarioMinimo,
      tetoINSS: parametros.tetoINSS,
    });
  }, [simState, stateLP]);

  function updateLP<K extends keyof StateLP>(key: K, value: StateLP[K]) {
    setStateLP((prev) => ({ ...prev, [key]: value }));
  }

  function carregarEstadoLP(novo: StateLP) {
    setStateLP(novo);
  }

  return { stateLP, resultadoLP, updateLP, carregarEstadoLP };
}
