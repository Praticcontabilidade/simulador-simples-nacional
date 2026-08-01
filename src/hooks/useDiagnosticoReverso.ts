import { useState, useMemo } from "react";
import { diagnosticarReverso, type InputDiagnostico, type ResultadoDiagnostico, type SituacaoEmpresa, type ModoEntrada } from "../lib/diagnosticoReverso";
import type { Anexo } from "../lib/calculos";

export interface StateDiagnostico {
  anexo: Anexo;
  situacao: SituacaoEmpresa;
  modo: ModoEntrada;
  dasValor: number;
  faturamentoMes: number;
}

const initialState: StateDiagnostico = {
  anexo: "I",
  situacao: "estabelecida",
  modo: "A",
  dasValor: 0,
  faturamentoMes: 0,
};

export function useDiagnosticoReverso() {
  const [state, setState] = useState<StateDiagnostico>(initialState);

  const input: InputDiagnostico = useMemo(
    () => ({
      anexo: state.anexo,
      situacao: state.situacao,
      modo: state.modo,
      dasValor: state.dasValor,
      faturamentoMes: state.modo === "B" ? state.faturamentoMes : undefined,
    }),
    [state]
  );

  const resultado: ResultadoDiagnostico = useMemo(() => diagnosticarReverso(input), [input]);

  function update<K extends keyof StateDiagnostico>(key: K, value: StateDiagnostico[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  function reiniciar() {
    setState(initialState);
  }

  return { state, input, resultado, update, reiniciar };
}
