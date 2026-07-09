import { useState, useMemo, useCallback } from "react";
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
  socios: number[];
  temFuncionarios: boolean;
  qtdFuncionarios: number;
  folhaPagamento: number;
  folhaProLabore12: number;
  fatorRAuto: boolean;
  crescimentoPctMensal: number;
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
  socios: [0],
  temFuncionarios: false,
  qtdFuncionarios: 0,
  folhaPagamento: 0,
  folhaProLabore12: 0,
  fatorRAuto: true,
  crescimentoPctMensal: 0,
};

export function useSimulador() {
  const [state, setState] = useState<SimuladorState>(initialState);
  // Chaves de campos preenchidos por importação (PDF) ainda não editados
  // manualmente pelo usuário — usado para exibir o indicador de origem.
  const [camposImportados, setCamposImportados] = useState<Set<string>>(new Set());

  const resultado: ResultadoCalculo = useMemo(() => {
    const inputs: InputsCalculo = { ...state };
    return calcularTudo(inputs);
  }, [state]);

  const limparMarca = useCallback((chave: string) => {
    setCamposImportados((prev) => {
      if (!prev.has(chave)) return prev;
      const next = new Set(prev);
      next.delete(chave);
      return next;
    });
  }, []);

  function update<K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
    limparMarca(key as string);
  }

  function updateFaturamento12(index: number, value: number) {
    setState((prev) => {
      const novo = [...prev.faturamento12Meses];
      novo[index] = value;
      return { ...prev, faturamento12Meses: novo };
    });
    limparMarca(`fat12-${index}`);
  }

  function updateFaturamento12Todos(value: number) {
    setState((prev) => ({ ...prev, faturamento12Meses: Array(12).fill(value) }));
    setCamposImportados((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      for (let i = 0; i < 12; i++) next.delete(`fat12-${i}`);
      return next;
    });
  }

  function updateSocio(index: number, value: number) {
    setState((prev) => {
      const novo = [...prev.socios];
      novo[index] = value;
      return { ...prev, socios: novo };
    });
    limparMarca(`socio-${index}`);
  }

  function adicionarSocio() {
    setState((prev) => ({ ...prev, socios: [...prev.socios, 0] }));
  }

  function removerSocio(index: number) {
    setState((prev) => {
      const novo = prev.socios.filter((_, i) => i !== index);
      return { ...prev, socios: novo.length > 0 ? novo : [0] };
    });
  }

  function carregarEstado(novoState: Partial<SimuladorState> & { prolabore?: number }) {
    // Merge com defaults para compatibilidade com simulações salvas antes
    // de novos campos existirem; migra prolabore único para socios[]
    const socios = Array.isArray(novoState.socios)
      ? novoState.socios
      : typeof novoState.prolabore === "number" && novoState.prolabore > 0
        ? [novoState.prolabore]
        : [0];
    setState({ ...initialState, ...novoState, socios });
    setCamposImportados(new Set());
  }

  /** Preenche campos vindos de uma importação (PDF), mantendo o restante e marcando a origem. */
  function aplicarImportacao(campos: Partial<SimuladorState>) {
    setState((prev) => ({ ...prev, ...campos }));
    setCamposImportados((prev) => {
      const next = new Set(prev);
      (Object.keys(campos) as (keyof SimuladorState)[]).forEach((chave) => {
        if (chave === "faturamento12Meses" && campos.faturamento12Meses) {
          campos.faturamento12Meses.forEach((_, i) => next.add(`fat12-${i}`));
        } else if (chave === "socios" && campos.socios) {
          campos.socios.forEach((_, i) => next.add(`socio-${i}`));
        } else {
          next.add(chave);
        }
      });
      return next;
    });
  }

  const isImportado = useCallback((chave: string) => camposImportados.has(chave), [camposImportados]);

  return {
    state,
    resultado,
    update,
    updateFaturamento12,
    updateFaturamento12Todos,
    updateSocio,
    adicionarSocio,
    removerSocio,
    carregarEstado,
    aplicarImportacao,
    isImportado,
  };
}
