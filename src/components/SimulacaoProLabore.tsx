import { useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js";
import { InputRow, InputMoney, fmt, fmtPct } from "./ui";
import { Grafico, PALETA, opcoesBase } from "./Grafico";
import { simularProLabore, type CenarioProLabore } from "../lib/simulacaoProLabore";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
}

function pct1(fracao: number): string {
  return (
    (fracao * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"
  );
}

/** Valor com sinal explicito: "+ R$ 1.000,00" economiza, "− R$ 1.000,00" encarece. */
function comSinal(valor: number): string {
  if (Math.abs(valor) < 0.005) return fmt(0);
  return `${valor > 0 ? "+" : "−"} ${fmt(Math.abs(valor))}`;
}

type Linha = {
  rotulo: string;
  valor: (c: CenarioProLabore) => string;
  destaque?: boolean;
};

const LINHAS: Linha[] = [
  { rotulo: "Pró-labore mensal (todos os sócios)", valor: (c) => fmt(c.prolaboreMensal) },
  { rotulo: "Folha + pró-labore em 12 meses", valor: (c) => fmt(c.folha12) },
  { rotulo: "Fator R", valor: (c) => fmtPct(c.fatorR) },
  { rotulo: "Anexo aplicável", valor: (c) => `Anexo ${c.anexo}` },
  { rotulo: "DAS se Anexo III", valor: (c) => fmt(c.dasAnexoIII) },
  { rotulo: "DAS se Anexo V", valor: (c) => fmt(c.dasAnexoV) },
  { rotulo: "DAS do mês", valor: (c) => fmt(c.das) },
  { rotulo: "INSS dos sócios", valor: (c) => fmt(c.inssSocios) },
  { rotulo: "IRRF dos sócios", valor: (c) => fmt(c.irrfSocios) },
  { rotulo: "Carga total do mês", valor: (c) => fmt(c.cargaMensal), destaque: true },
  { rotulo: "Líquido dos sócios", valor: (c) => fmt(c.liquidoSocios) },
];

export function SimulacaoProLabore({ state, resultado }: Props) {
  const atuais = state.pagaProLabore ? state.socios : state.socios.map(() => 0);
  const prolaboreAtual = atuais.reduce((a, v) => a + (v > 0 ? v : 0), 0);
  const folhaFuncionarios = state.temFuncionarios ? state.folhaPagamento : 0;

  // null = ainda nao editado: parte do minimo para 28%, que e a pergunta mais comum.
  const [valorDigitado, setValorDigitado] = useState<number | null>(null);

  const minimo = useMemo(
    () =>
      simularProLabore({
        rbt12: resultado.rbt12Considerado,
        faturamentoMes: state.faturamentoMes,
        folhaFuncionariosMes: folhaFuncionarios,
        prolaboreAtualPorSocio: atuais,
        prolaboreSimuladoTotal: 0,
      }).prolaboreMinimo28,
    [resultado.rbt12Considerado, state.faturamentoMes, folhaFuncionarios, atuais]
  );

  const prolaboreSimulado = valorDigitado ?? minimo;

  const r = useMemo(
    () =>
      simularProLabore({
        rbt12: resultado.rbt12Considerado,
        faturamentoMes: state.faturamentoMes,
        folhaFuncionariosMes: folhaFuncionarios,
        prolaboreAtualPorSocio: atuais,
        prolaboreSimuladoTotal: prolaboreSimulado,
      }),
    [resultado.rbt12Considerado, state.faturamentoMes, folhaFuncionarios, atuais, prolaboreSimulado]
  );

  const configGrafico: ChartConfiguration = useMemo(
    () => ({
      type: "line",
      data: {
        labels: r.transicao.map((m) => `Mês ${m.mes}`),
        datasets: [
          {
            label: "Fator R",
            data: r.transicao.map((m) => m.fatorR * 100),
            borderColor: PALETA.simplesMedio,
            backgroundColor: "rgba(29, 78, 216, 0.08)",
            borderWidth: 2,
            fill: true,
            tension: 0.2,
            pointRadius: r.transicao.map((m) => (m.mes === r.mesQueAtinge28 ? 6 : 3)),
            pointBackgroundColor: r.transicao.map((m) =>
              m.anexo === "III" ? PALETA.destaque : PALETA.simplesClaro
            ),
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1,
          },
          {
            label: "Limite de 28%",
            data: r.transicao.map(() => r.limiteFatorR * 100),
            borderColor: PALETA.comparativo,
            borderWidth: 1.5,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        ...opcoesBase,
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 10 } } },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${Number(ctx.parsed.y).toLocaleString("pt-BR", {
                  maximumFractionDigits: 2,
                })}%`,
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: PALETA.texto, font: { size: 10 } } },
          y: {
            beginAtZero: true,
            grid: { color: PALETA.grade },
            ticks: { color: PALETA.texto, font: { size: 10 }, callback: (v) => `${v}%` },
          },
        },
      },
    }),
    [r]
  );

  if (state.anexo !== "III" && state.anexo !== "V") {
    return (
      <p className="text-xs text-gray-400 border-t border-gray-200 pt-3">
        A simulação de pró-labore compara os Anexos III e V pelo Fator R. Selecione o Anexo III ou V
        no bloco 1 para usá-la.
      </p>
    );
  }

  if (resultado.rbt12Considerado <= 0 || state.faturamentoMes <= 0) {
    return (
      <p className="text-xs text-gray-400 border-t border-gray-200 pt-3">
        Informe o faturamento dos últimos 12 meses e o do mês de referência para simular o efeito do
        pró-labore no Fator R.
      </p>
    );
  }

  const semMudanca = Math.abs(prolaboreSimulado - prolaboreAtual) < 0.005;
  const compensa = r.economiaMensalEstabilizada > 0.005;
  const mudaAnexo = r.hoje.anexo !== r.simulado.anexo;

  let quandoAtinge: string;
  if (r.hoje.anexo === "III") {
    quandoAtinge = "A empresa já está no Anexo III hoje.";
  } else if (r.mesQueAtinge28 === null) {
    quandoAtinge = `Com esse valor o Fator R não chega a ${pct1(r.limiteFatorR)} — a empresa continua no Anexo V.`;
  } else if (r.mesQueAtinge28 === 13) {
    quandoAtinge =
      "O Fator R só chega a 28% depois de 12 meses completos com o novo valor — a partir do 13º mês a empresa passa ao Anexo III.";
  } else {
    quandoAtinge = `O Fator R passa de 28% no mês ${r.mesQueAtinge28}: a partir daí o DAS já é calculado pelo Anexo III.`;
  }

  return (
    <div className="border-t border-gray-200 pt-4 space-y-3">
      <div>
        <p className="text-sm font-semibold text-blue-900">Simulação: e se o pró-labore mudar?</p>
        <p className="text-xs text-gray-500 mt-0.5">
          Veja o efeito de um novo pró-labore no Fator R, no Anexo (III ou V) e na carga total ao longo
          dos próximos 12 meses. Não altera os valores da simulação principal.
        </p>
      </div>

      <InputRow
        label="Novo pró-labore mensal (total dos sócios)"
        hint={`Hoje: ${fmt(prolaboreAtual)} · mínimo para ${pct1(r.limiteFatorR)}: ${fmt(minimo)}`}
      >
        <InputMoney value={prolaboreSimulado} onChange={setValorDigitado} />
      </InputRow>

      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setValorDigitado(minimo)}
          className="border border-blue-300 text-blue-700 hover:bg-blue-50 rounded px-2.5 py-1 transition-colors"
        >
          Usar o mínimo para 28% ({fmt(minimo)})
        </button>
        <button
          type="button"
          onClick={() => setValorDigitado(prolaboreAtual)}
          className="border border-gray-300 text-gray-600 hover:bg-gray-50 rounded px-2.5 py-1 transition-colors"
        >
          Voltar ao atual ({fmt(prolaboreAtual)})
        </button>
      </div>

      {/* Comparação hoje x simulado */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[440px]">
          <thead>
            <tr className="bg-gray-100 text-xs">
              <th className="text-left px-3 py-1.5 font-semibold text-gray-700"></th>
              <th className="text-right px-3 py-1.5 font-semibold text-gray-700">Hoje</th>
              <th className="text-right px-3 py-1.5 font-semibold text-gray-700">Simulado (após 12 meses)</th>
            </tr>
          </thead>
          <tbody>
            {LINHAS.map((linha) => {
              const ehAnexo = linha.rotulo === "Anexo aplicável";
              return (
                <tr
                  key={linha.rotulo}
                  className={`border-t border-gray-100 text-xs ${linha.destaque ? "bg-gray-50 font-semibold" : ""}`}
                >
                  <td className="px-3 py-1 text-gray-700">{linha.rotulo}</td>
                  <td className={`text-right px-3 py-1 font-mono ${ehAnexo && r.hoje.anexo === "III" ? "text-green-700 font-semibold" : ""}`}>
                    {linha.valor(r.hoje)}
                  </td>
                  <td className={`text-right px-3 py-1 font-mono ${ehAnexo && r.simulado.anexo === "III" ? "text-green-700 font-semibold" : ""}`}>
                    {linha.valor(r.simulado)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Veredito */}
      <div
        className={`rounded border px-3 py-2.5 text-sm space-y-1 ${
          semMudanca
            ? "bg-gray-50 border-gray-200 text-gray-700"
            : compensa
            ? "bg-green-50 border-green-200 text-green-900"
            : "bg-orange-50 border-orange-200 text-orange-900"
        }`}
      >
        <p>{quandoAtinge}</p>
        <p>
          Depois de estabilizado: <strong className="font-mono">{comSinal(r.economiaMensalEstabilizada)}</strong>{" "}
          por mês · nos 12 primeiros meses, somando a transição:{" "}
          <strong className="font-mono">{comSinal(r.economia12Meses)}</strong>.
        </p>
        <p className="text-xs">
          {semMudanca
            ? "O valor simulado é igual ao pró-labore atual. Informe outro valor ou use o mínimo para 28%."
            : compensa
            ? mudaAnexo
              ? "Compensa: a queda do DAS com o Anexo III supera o INSS e o IRRF sobre o pró-labore adicional."
              : "Compensa: a carga total cai com esse pró-labore."
            : mudaAnexo
            ? "Não compensa: o INSS e o IRRF sobre o pró-labore adicional superam a economia no DAS com o Anexo III."
            : "Não compensa: a carga total sobe com esse pró-labore, sem mudança de anexo."}
        </p>
      </div>

      {/* Transição mês a mês */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
          Transição nos 12 meses
        </p>
        <Grafico
          config={configGrafico}
          altura={190}
          ariaLabel={`Gráfico de linha do Fator R mês a mês nos 12 meses após a mudança do pró-labore para ${fmt(
            prolaboreSimulado
          )}, de ${pct1(r.transicao[0].fatorR)} no mês 1 a ${pct1(
            r.transicao[11].fatorR
          )} no mês 12, contra o limite de ${pct1(r.limiteFatorR)}. ${quandoAtinge} Os valores exatos estão na tabela abaixo.`}
        />
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-xs border-collapse min-w-[440px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-2 py-1 font-semibold text-gray-700">Mês</th>
                <th className="text-right px-2 py-1 font-semibold text-gray-700">Fator R</th>
                <th className="text-center px-2 py-1 font-semibold text-gray-700">Anexo</th>
                <th className="text-right px-2 py-1 font-semibold text-gray-700">DAS</th>
                <th className="text-right px-2 py-1 font-semibold text-gray-700">Carga total</th>
                <th className="text-right px-2 py-1 font-semibold text-gray-700">vs. hoje</th>
              </tr>
            </thead>
            <tbody>
              {r.transicao.map((m) => (
                <tr
                  key={m.mes}
                  className={`border-t border-gray-100 ${m.mes === r.mesQueAtinge28 ? "bg-green-50" : ""}`}
                >
                  <td className="px-2 py-0.5 font-mono">{m.mes}</td>
                  <td className="text-right px-2 py-0.5 font-mono">{fmtPct(m.fatorR)}</td>
                  <td className={`text-center px-2 py-0.5 font-mono ${m.anexo === "III" ? "text-green-700 font-semibold" : "text-gray-600"}`}>
                    {m.anexo}
                  </td>
                  <td className="text-right px-2 py-0.5 font-mono">{fmt(m.das)}</td>
                  <td className="text-right px-2 py-0.5 font-mono">{fmt(m.cargaMensal)}</td>
                  <td className={`text-right px-2 py-0.5 font-mono ${m.economia > 0.005 ? "text-green-700" : m.economia < -0.005 ? "text-red-600" : "text-gray-400"}`}>
                    {comSinal(m.economia)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-gray-400 leading-relaxed">
        Premissas: o novo pró-labore é pago a partir do mês 1, e o Fator R de cada mês usa a folha dos 12
        meses anteriores — por isso a mudança de anexo não é imediata. Faturamento e RBT12 constantes;
        “Hoje” considera o pró-labore atual mantido por 12 meses. Com mais de um sócio, o novo valor é
        repartido na proporção atual. Carga total = DAS bruto + INSS (11%) + IRRF dos sócios; nos Anexos
        III e V a contribuição patronal já está dentro do DAS.
      </p>
    </div>
  );
}
