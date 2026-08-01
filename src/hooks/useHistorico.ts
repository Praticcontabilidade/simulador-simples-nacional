import { useState, useCallback } from "react";
import {
  salvarSimulacao,
  salvarDiagnostico,
  listarSimulacoes,
  excluirSimulacao,
  limparHistorico,
  type SimulacaoSalva,
  type EstadoCompleto,
  type ResumoSimulacao,
  type EstadoDiagnostico,
  type ResumoDiagnostico,
} from "../lib/historico";

export function useHistorico() {
  const [simulacoes, setSimulacoes] = useState<SimulacaoSalva[]>(() => {
    try { return listarSimulacoes(); } catch { return []; }
  });
  const [erro, setErro] = useState<string | null>(null);

  const atualizar = useCallback(() => {
    try {
      setSimulacoes(listarSimulacoes());
      setErro(null);
    } catch {
      setErro("Erro ao acessar o histórico salvo.");
    }
  }, []);

  const salvar = useCallback(
    (nome: string, estado: EstadoCompleto, resumo: ResumoSimulacao): boolean => {
      try {
        salvarSimulacao(nome, estado, resumo);
        atualizar();
        return true;
      } catch {
        setErro("Não foi possível salvar a simulação.");
        return false;
      }
    },
    [atualizar]
  );

  const salvarDiag = useCallback(
    (nome: string, nomeEmpresa: string, estado: EstadoDiagnostico, resumo: ResumoDiagnostico): boolean => {
      try {
        salvarDiagnostico(nome, nomeEmpresa, estado, resumo);
        atualizar();
        return true;
      } catch {
        setErro("Não foi possível salvar o diagnóstico.");
        return false;
      }
    },
    [atualizar]
  );

  const excluir = useCallback(
    (id: string) => {
      try {
        excluirSimulacao(id);
        atualizar();
      } catch {
        setErro("Erro ao excluir simulação.");
      }
    },
    [atualizar]
  );

  const limpar = useCallback(() => {
    try {
      limparHistorico();
      atualizar();
    } catch {
      setErro("Erro ao limpar histórico.");
    }
  }, [atualizar]);

  return { simulacoes, salvar, salvarDiagnostico: salvarDiag, excluir, limpar, erro };
}
