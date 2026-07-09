import { describe, it, expect } from "vitest";
import { codificarDados, decodificarDados } from "./compartilhar";
import type { SimuladorState } from "../hooks/useSimulador";
import type { StateLP } from "../hooks/useSimuladorLP";

const simState: SimuladorState = {
  nomeEmpresa: "Empresa Açaí & Cia — Ltda.",
  anexo: "III",
  dataInicio: "2020-01",
  mesReferencia: "2026-05",
  faturamento12Meses: [10000, 20000, 15000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  faturamentoMes: 25000,
  retencaoPisCofins: false,
  substituicaoIcmsIss: true,
  pagaProLabore: true,
  socios: [3000, 1500.5],
  temFuncionarios: true,
  qtdFuncionarios: 3,
  folhaPagamento: 9000,
  folhaProLabore12: 0,
  fatorRAuto: true,
  crescimentoPctMensal: 2.5,
};

const stateLP: StateLP = {
  atividade: "servicosGeral",
  aliquotaICMSPct: 0,
  aliquotaISSPct: 5,
};

describe("codificarDados / decodificarDados", () => {
  it("round-trip preserva todos os dados, incluindo acentos e caracteres especiais", () => {
    const codigo = codificarDados({ simState, stateLP });
    const decodificado = decodificarDados(codigo);
    expect(decodificado).toEqual({ simState, stateLP });
  });

  it("preserva valores decimais no array de sócios", () => {
    const codigo = codificarDados({ simState, stateLP });
    const decodificado = decodificarDados(codigo);
    expect(decodificado?.simState.socios).toEqual([3000, 1500.5]);
  });

  it("retorna null para string inválida (não-base64)", () => {
    expect(decodificarDados("$$$ isso nao eh base64 $$$")).toBeNull();
  });

  it("retorna null para base64 válido mas JSON corrompido", () => {
    const base64Invalido = Buffer.from("{ nao fecha", "utf-8").toString("base64");
    expect(decodificarDados(base64Invalido)).toBeNull();
  });

  it("retorna null quando faltam campos obrigatórios", () => {
    const semStateLP = Buffer.from(JSON.stringify({ simState }), "utf-8").toString("base64");
    expect(decodificarDados(semStateLP)).toBeNull();
  });

  it("retorna null para JSON que não é um objeto", () => {
    const numeroSozinho = Buffer.from("42", "utf-8").toString("base64");
    expect(decodificarDados(numeroSozinho)).toBeNull();
  });
});
