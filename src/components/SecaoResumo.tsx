import { useMemo } from "react";
import { Section, ResultRow, fmt, fmtPct } from "./ui";
import { Grafico, TONS_SIMPLES, moedaCompleta, opcoesBase } from "./Grafico";
import type { ChartConfiguration } from "chart.js";
import type { ResultadoCalculo } from "../lib/calculos";

interface Props {
  resultado: ResultadoCalculo;
  faturamentoMes: number;
  numero: number;
}

export function SecaoResumo({ resultado, faturamentoMes, numero }: Props) {
  const inssPatronalSistemaS =
    resultado.cppPatronalProLabore + resultado.cppPatronalFolha + resultado.ratOutrasEntidades;

  const configRosca: ChartConfiguration = useMemo(() => {
    const { reparticao } = resultado;
    // A reparticao e calculada sobre o DAS bruto; retencao de PIS/COFINS e
    // substituicao de ICMS/ISS zeram exatamente essas parcelas no DAS ajustado.
    const pisCofinsRetido = resultado.deducaoPisCofins > 0;
    const icmsIssSubstituido = resultado.deducaoIcmsIss > 0;

    const fatias: Array<{ rotulo: string; valor: number }> = [
      { rotulo: "IRPJ", valor: reparticao.irpj },
      { rotulo: "CSLL", valor: reparticao.csll },
      { rotulo: "COFINS", valor: pisCofinsRetido ? 0 : reparticao.cofins },
      { rotulo: "PIS", valor: pisCofinsRetido ? 0 : reparticao.pis },
      { rotulo: "CPP (no DAS)", valor: reparticao.cpp },
      { rotulo: "ICMS", valor: icmsIssSubstituido ? 0 : reparticao.icms },
      { rotulo: "ISS", valor: icmsIssSubstituido ? 0 : reparticao.iss },
      { rotulo: "IPI", valor: reparticao.ipi },
      { rotulo: "INSS Patronal + RAT/Sistema S", valor: inssPatronalSistemaS },
      { rotulo: "FGTS", valor: resultado.fgts },
    ].filter((f) => f.valor > 0);

    return {
      type: "doughnut",
      data: {
        labels: fatias.map((f) => f.rotulo),
        datasets: [
          {
            data: fatias.map((f) => f.valor),
            backgroundColor: fatias.map((_, i) => TONS_SIMPLES[i % TONS_SIMPLES.length]),
            borderColor: "#ffffff",
            borderWidth: 2,
          },
        ],
      },
      options: {
        ...opcoesBase,
        cutout: "55%",
        plugins: {
          legend: {
            position: "right",
            labels: { boxWidth: 12, font: { size: 10 }, padding: 8 },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const total = fatias.reduce((a, f) => a + f.valor, 0);
                const valor = Number(ctx.parsed);
                const pct = total > 0 ? ((valor / total) * 100).toFixed(1) : "0";
                return `${ctx.label}: ${moedaCompleta(valor)} (${pct}%)`;
              },
            },
          },
        },
      },
    };
  }, [resultado, inssPatronalSistemaS]);

  const temComposicao = resultado.totalTributosEncargos > 0;

  return (
    <Section number={numero} title="Resumo — Custo Tributário Total no Mês">
      {temComposicao && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            Composição da carga tributária
          </p>
          <Grafico
            config={configRosca}
            altura={200}
            ariaLabel={`Gráfico de rosca com a composição da carga tributária do mês, total de ${fmt(
              resultado.totalTributosEncargos
            )}, repartido por tributo. Os valores exatos estão no detalhamento abaixo.`}
          />
        </div>
      )}

      {/* Detalhamento por imposto */}
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Detalhamento por tributo</p>
      <div className="space-y-1">
        <ResultRow label="DAS (Simples Nacional, ajustado)" value={fmt(resultado.dasAjustado)} />
        {inssPatronalSistemaS > 0 && (
          <ResultRow
            label="INSS Patronal + RAT/Sistema S (Anexo IV)"
            value={fmt(inssPatronalSistemaS)}
          />
        )}
        {resultado.fgts > 0 && <ResultRow label="FGTS (8% sobre a folha)" value={fmt(resultado.fgts)} />}
      </div>

      <div className="border-t border-gray-300 pt-1 mt-1" />
      <div className="space-y-1">
        <ResultRow
          label="TOTAL de tributos e encargos no mês (custo da empresa)"
          value={fmt(resultado.totalTributosEncargos)}
          highlight
        />
        <ResultRow
          label="Carga tributária efetiva sobre o faturamento do mês"
          value={faturamentoMes > 0 ? fmtPct(resultado.cargaTributariaEfetiva) : "—"}
          highlight
        />
      </div>

      {/* Retenções informativas */}
      {(resultado.inssDoSocio > 0 || resultado.irrfDoSocio > 0 || resultado.inssFolhaFuncionarios > 0) && (
        <>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-2">
            Retenções (descontadas dos salários — não somam no custo da empresa)
          </p>
          <div className="space-y-1">
            {resultado.inssDoSocio > 0 && (
              <ResultRow label="INSS do sócio (11% sobre pró-labore)" value={fmt(resultado.inssDoSocio)} />
            )}
            {resultado.irrfDoSocio > 0 && (
              <ResultRow label="IRRF do sócio (tabela progressiva sobre o pró-labore)" value={fmt(resultado.irrfDoSocio)} />
            )}
            {resultado.inssFolhaFuncionarios > 0 && (
              <ResultRow
                label="INSS dos funcionários (estimado pela tabela progressiva)"
                value={fmt(resultado.inssFolhaFuncionarios)}
              />
            )}
          </div>
        </>
      )}

      {resultado.prolaboreLiquido > 0 && (
        <div className="mt-1">
          <ResultRow
            label="Pró-labore líquido do sócio (referência)"
            value={fmt(resultado.prolaboreLiquido)}
            bold
          />
        </div>
      )}
    </Section>
  );
}
