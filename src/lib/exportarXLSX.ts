import type { SimuladorState } from "../hooks/useSimulador";
import type { StateLP } from "../hooks/useSimuladorLP";
import { projetarAnual, type ResultadoCalculo } from "./calculos";
import { parametrosLP, type ResultadoLucroPresumido } from "./calculosLucroPresumido";

function getLabelMes(mesReferencia: string, index: number): string {
  if (!mesReferencia) return `Mês ${index + 1}`;
  const [ano, mes] = mesReferencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 - 12 + index, 1);
  return d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
}

/** Gera e dispara o download de uma planilha XLSX com o comparativo completo da simulação. */
export async function exportarSimulacaoXLSX(
  state: SimuladorState,
  stateLP: StateLP,
  resultadoSN: ResultadoCalculo,
  resultadoLP: ResultadoLucroPresumido
): Promise<void> {
  const XLSX = await import("xlsx");

  const wb = XLSX.utils.book_new();

  const encargosFolPagSN = resultadoSN.cppPatronalProLabore + resultadoSN.totalEncargosFunc;
  const encargosFolPagLP = resultadoLP.cppPatronalProLabore + resultadoLP.totalEncargosFunc;

  const resumo: (string | number)[][] = [
    ["PRATIC Contabilidade — Simulador de Tributação"],
    [],
    ["Empresa", state.nomeEmpresa || "-"],
    ["Competência", state.mesReferencia],
    ["Anexo do Simples", `Anexo ${state.anexo}`],
    ["Faturamento do mês (R$)", state.faturamentoMes],
    [],
    ["", "Simples Nacional", "Lucro Presumido"],
    ["Tributos sobre o faturamento (R$)", resultadoSN.dasAjustado, resultadoLP.impostos.totalImpostos],
    ["Encargos sobre FolPag (R$)", encargosFolPagSN, encargosFolPagLP],
    ["Total tributos e encargos (R$)", resultadoSN.totalTributosEncargos, resultadoLP.totalTributosEncargos],
    ["Carga tributária efetiva", resultadoSN.cargaTributariaEfetiva, resultadoLP.cargaTributariaEfetiva],
    ["Pró-labore líquido — referência (R$)", resultadoSN.prolaboreLiquido, resultadoLP.prolaboreLiquido],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumo), "Resumo");

  const fatRows: (string | number)[][] = [["Mês", "Faturamento (R$)"]];
  state.faturamento12Meses.forEach((v, i) => fatRows.push([getLabelMes(state.mesReferencia, i), v]));
  fatRows.push([]);
  fatRows.push(["RBT12 (soma dos 12 meses)", resultadoSN.rbt12]);
  fatRows.push(["RBT12 considerado p/ enquadramento", resultadoSN.rbt12Considerado]);
  fatRows.push(["Faturamento médio mensal", resultadoSN.faturamentoMedioMensal]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(fatRows), "Faturamento 12 meses");

  const snRows: (string | number)[][] = [
    ["Simples Nacional — Detalhamento"],
    [],
    ["Faixa de enquadramento", resultadoSN.faixaEnquadrada?.faixa ?? "-"],
    ["Alíquota nominal", resultadoSN.faixaEnquadrada?.aliquotaNominal ?? "-"],
    ["Alíquota efetiva", resultadoSN.aliquotaEfetiva],
    ["DAS bruto (R$)", resultadoSN.dasBruto],
    ["Dedução PIS/COFINS (R$)", resultadoSN.deducaoPisCofins],
    ["Dedução ICMS/ISS (R$)", resultadoSN.deducaoIcmsIss],
    ["DAS ajustado — a recolher (R$)", resultadoSN.dasAjustado],
    ["INSS dos sócios (R$)", resultadoSN.inssDoSocio],
    ["CPP Patronal s/ pró-labore (R$)", resultadoSN.cppPatronalProLabore],
    ["FGTS (R$)", resultadoSN.fgts],
    ["CPP Patronal s/ folha (R$)", resultadoSN.cppPatronalFolha],
    ["RAT + Outras Entidades (R$)", resultadoSN.ratOutrasEntidades],
    ["TOTAL tributos e encargos (R$)", resultadoSN.totalTributosEncargos],
    ["Carga tributária efetiva", resultadoSN.cargaTributariaEfetiva],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(snRows), "Simples Nacional");

  const lpRows: (string | number)[][] = [
    ["Lucro Presumido — Detalhamento"],
    [],
    ["Atividade", parametrosLP.atividades[stateLP.atividade].label],
    ["IRPJ (R$)", resultadoLP.impostos.irpj],
    ["CSLL (R$)", resultadoLP.impostos.csll],
    ["PIS (R$)", resultadoLP.impostos.pis],
    ["COFINS (R$)", resultadoLP.impostos.cofins],
    ["ICMS (R$)", resultadoLP.impostos.icms],
    ["ISS (R$)", resultadoLP.impostos.iss],
    ["Total de impostos sobre faturamento (R$)", resultadoLP.impostos.totalImpostos],
    ["CPP Patronal s/ pró-labore (R$)", resultadoLP.cppPatronalProLabore],
    ["FGTS (R$)", resultadoLP.fgts],
    ["CPP Patronal s/ folha (R$)", resultadoLP.cppPatronalFolha],
    ["RAT + Outras Entidades (R$)", resultadoLP.ratOutrasEntidades],
    ["TOTAL tributos e encargos (R$)", resultadoLP.totalTributosEncargos],
    ["Carga tributária efetiva", resultadoLP.cargaTributariaEfetiva],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lpRows), "Lucro Presumido");

  if (state.faturamentoMes > 0) {
    const projecao = projetarAnual(
      state.faturamento12Meses,
      state.faturamentoMes,
      state.crescimentoPctMensal,
      state.anexo,
      state.mesReferencia
    );
    const projRows: (string | number)[][] = [
      ["Mês", "Faturamento (R$)", "RBT12 (R$)", "Faixa", "Alíquota Efetiva", "DAS (R$)"],
    ];
    projecao.forEach((m) =>
      projRows.push([m.competencia, m.faturamento, m.rbt12, m.faixa, m.aliquotaEfetiva, m.das])
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(projRows), "Projeção Anual");
  }

  const nomeArquivo = `Simulacao_${(state.nomeEmpresa || "Empresa").replace(/[^\w]+/g, "_")}_${state.mesReferencia}.xlsx`;
  XLSX.writeFile(wb, nomeArquivo);
}
