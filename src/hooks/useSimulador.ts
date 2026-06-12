import { useState, useMemo } from "react";
import { calcularTudo, type Anexo, type InputsCalculo, type ResultadoCalculo } from "../lib/calculos";

const mesAtual = new Date();
const mesAtualStr = `${mesAtual.getFullYear()}-${String(mesAtual.getMonth() + 1).padStart(2, "0")}`;
const anoMesAnterior = new Date(mesAtual.getFullYear(), mesAtual.getMonth() - 1, 1);
const dataInicioDefault = `${anoMesAnterior.getFullYear()}-${String(anoMesAnterior.getMonth() + 1).padStart(2, "0")}`;

export interface SimuladorState {
  nomeEmpresa: string;
  anexo: Anexo;
  dataInicio: string;
  mesReferencia: string;
  faturamento12Meses: number[];
  faturamentoMes: number;
  retencaoPisCofins: boolean;
  substituicaoIcmsIss: boolean;
  pagaProLabore: boolean;
  prolabore: number;
  temFuncionarios: boolean;
  qtdFuncionarios: number;
  folhaPagamento: number;
  folhaProLabore12: number;
}

const initialState: SimuladorState = {
  nomeEmpresa: "",
  anexo: "I",
  dataInicio: dataInicioDefault,
  mesReferencia: mesAtualStr,
  faturamento12Meses: Array(12).fill(0),
  faturamentoMes: 0,
  retencaoPisCofins: false,
  substituicaoIcmsIss: false,
  pagaProLabore: false,
  prolabore: 0,
  temFuncionarios: false,
  qtdFuncionarios: 0,
  folhaPagamento: 0,
  folhaProLabore12: 0,
};

export function useSimulador() {
  const [state, setState] = useState<SimuladorState>(initialState);

  const resultado: ResultadoCalculo = useMemo(() => {
    const inputs: InputsCalculo = { ...state };
    return calcularTudo(inputs);
  }, [state]);

  function update<K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  function updateFaturamento12(index: number, value: number) {
    setState((prev) => {
      const novo = [...prev.faturamento12Meses];
      novo[index] = value;
      return { ...prev, faturamento12Meses: novo };
    });
  }

  function carregarEstado(novoState: SimuladorState) {
    setState(novoState);
  }

  return { state, resultado, update, updateFaturamento12, carregarEstado };
}
