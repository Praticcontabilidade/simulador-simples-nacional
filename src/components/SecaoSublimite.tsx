import { AlertTriangle, CheckCircle2, Info, Scale } from "lucide-react";
import { Section, InputRow, InputMoney, ResultRow, fmt, fmtPct } from "./ui";
import type { SimuladorState } from "../hooks/useSimulador";
import type { ResultadoCalculo } from "../lib/calculos";
import { LIMITE_SN, SUBLIMITE_PADRAO, SUBLIMITE_REDUZIDO } from "../lib/calculosOficiais";

interface Props {
  state: SimuladorState;
  resultado: ResultadoCalculo;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  numero: number;
}

function PctInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="relative w-28">
      <input
        type="number"
        min={0}
        max={100}
        step={0.01}
        value={value === 0 ? "" : +(value * 100).toFixed(4)}
        placeholder="0,00"
        onChange={(e) => {
          const n = parseFloat(e.target.value.replace(",", "."));
          onChange(Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) / 100 : 0);
        }}
        className="w-full border border-gray-300 rounded bg-yellow-50 pl-2 pr-7 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-400"
      />
      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
    </div>
  );
}

/**
 * Limite, sublimite e segregação de receita (arts. 12 e 24 da Res. CGSN 140/2018).
 *
 * O gatilho de limite e sublimite é a receita acumulada no ano (RBA) ou no ano
 * anterior (RBAA) — não a RBT12. É aqui que aparece o cálculo que o PGDAS-D faz
 * e que o simulador não fazia: quando a RBA passa do sublimite, a receita do mês
 * se divide em parcelas com alíquotas diferentes.
 */
export function SecaoSublimite({ state, resultado, update, numero }: Props) {
  const s = resultado.situacaoLimites;
  const ap = resultado.apuracao;
  const pctSublimite = s.sublimite > 0 ? s.rba / s.sublimite : 0;
  const pctLimite = s.rba / LIMITE_SN;

  const grave = s.efeitoExclusao !== "nenhum";
  const atencao = !grave && (s.excedeuSublimite || s.icmsIssForaDoDAS);

  return (
    <Section number={numero} title="Limite, sublimite e segregação de receita">
      <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded px-3 py-2">
        <Info size={14} className="shrink-0 mt-0.5" />
        <span>
          O que dispara o limite e o sublimite é a <strong>receita acumulada no ano</strong> (RBA)
          ou no ano anterior (RBAA), não a RBT12. A RBT12 define apenas a faixa e a alíquota.
        </span>
      </div>

      <InputRow label="Sublimite de ICMS/ISS da UF" hint="Res. CGSN 140/2018, art. 9º">
        <select
          value={state.sublimite}
          onChange={(e) => update("sublimite", Number(e.target.value))}
          className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white"
        >
          <option value={SUBLIMITE_PADRAO}>R$ 3.600.000,00 (padrão)</option>
          <option value={SUBLIMITE_REDUZIDO}>R$ 1.800.000,00 (UF com até 1% do PIB)</option>
        </select>
      </InputRow>

      <InputRow
        label="Receita acumulada no ano anterior (RBAA)"
        hint="Se passou do sublimite, o ICMS/ISS fica fora do DAS o ano todo"
      >
        <InputMoney
          value={state.rbaa ?? 0}
          onChange={(v) => update("rbaa", v > 0 ? v : null)}
        />
      </InputRow>

      <div className="space-y-1 pt-1">
        <ResultRow label="Receita acumulada no ano (RBA, com o mês)" value={fmt(s.rba)} bold />
        <ResultRow
          label={`% do sublimite (${fmt(s.sublimite)})`}
          value={fmtPct(pctSublimite)}
        />
        <ResultRow label={`% do limite (${fmt(LIMITE_SN)})`} value={fmtPct(pctLimite)} />
      </div>

      {/* Barra do sublimite */}
      <div>
        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
          <div
            className={`h-2 ${grave ? "bg-red-600" : atencao ? "bg-orange-500" : "bg-green-500"}`}
            style={{ width: `${Math.min(pctSublimite * 100, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-400 mt-1">
          <span>0</span>
          <span>sublimite {fmt(s.sublimite)}</span>
        </div>
      </div>

      {s.mensagens.length > 0 && (
        <div
          className={`rounded border-2 px-3 py-2 space-y-1 text-sm ${
            grave
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-orange-50 border-orange-300 text-orange-900"
          }`}
        >
          {s.mensagens.map((m, i) => (
            <div key={i} className="flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{m}</span>
            </div>
          ))}
        </div>
      )}

      {s.mensagens.length === 0 && (
        <div className="flex items-center gap-2 text-sm text-green-800 bg-green-50 border border-green-200 rounded px-3 py-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>Dentro do sublimite e do limite: todos os tributos continuam no DAS.</span>
        </div>
      )}

      {/* Segregação do art. 24 */}
      {ap.houveSegregacao && (
        <div className="border border-blue-200 rounded overflow-hidden">
          <div className="bg-blue-50 px-3 py-2 flex items-center gap-2 text-sm font-semibold text-blue-900">
            <Scale size={15} />
            Receita do mês segregada (art. 24 da Res. CGSN 140/2018)
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
              <tr>
                <th className="text-left px-3 py-1.5 font-medium">Parcela</th>
                <th className="text-right px-3 py-1.5 font-medium">Receita</th>
                <th className="text-right px-3 py-1.5 font-medium">Alíquota</th>
                <th className="text-right px-3 py-1.5 font-medium">Valor</th>
              </tr>
            </thead>
            <tbody>
              {ap.parcelas.map((p) => (
                <tr key={p.rotulo} className="border-t border-gray-100">
                  <td className="px-3 py-1.5">
                    <span className="font-mono text-xs bg-gray-100 rounded px-1 mr-2">{p.rotulo}</span>
                    <span className="text-gray-600 text-xs">{p.descricao}</span>
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono">{fmt(p.receita)}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{fmtPct(p.aliquota)}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{fmt(p.valor)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-gray-200 bg-gray-50 font-semibold">
                <td className="px-3 py-1.5">Total do DAS</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmt(state.faturamentoMes)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtPct(ap.aliquotaEfetivaMedia)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmt(ap.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {ap.icmsIssPelaQuintaFaixa && (
        <div className="flex items-start gap-2 text-sm bg-yellow-50 border border-yellow-300 rounded px-3 py-2 text-yellow-900">
          <Info size={15} className="shrink-0 mt-0.5" />
          <span>
            RBT12 na 6ª faixa com o sublimite ainda não excedido: o ICMS/ISS continua
            devido no DAS, calculado pela fórmula da 5ª faixa e <strong>somado</strong> à
            alíquota da 6ª faixa (art. 21, III, "b"). A tabela da 6ª faixa traz ICMS/ISS = 0%,
            mas o tributo não desaparece.
          </span>
        </div>
      )}

      {resultado.apuracao.issExcedenteRedistribuido > 0 && (
        <div className="text-xs text-gray-500 px-1">
          Teto de 5% do ISS aplicado (art. 21, III, "a"): o ISS efetivo seria{" "}
          {fmtPct(resultado.apuracao.issAntesTeto)} e foi travado em 5,00%; os{" "}
          {fmtPct(resultado.apuracao.issExcedenteRedistribuido)} de diferença foram
          redistribuídos entre os tributos federais da mesma faixa.
        </div>
      )}

      {/* ICMS/ISS por fora */}
      {s.icmsIssForaDoDAS && (
        <div className="border-2 border-orange-300 bg-orange-50 rounded px-3 py-3 space-y-2">
          <div className="text-sm font-semibold text-orange-900">
            ICMS/ISS fora do DAS — apuração estadual/municipal
          </div>
          <p className="text-xs text-orange-800">
            {resultado.porFora.motivo} Informe as alíquotas do município e do estado para o
            simulador somar esse custo. Sem elas, a carga total aparece menor do que é.
          </p>
          <div className="flex flex-wrap gap-4">
            <InputRow label="ISS do município">
              <PctInput
                value={state.aliquotaIssMunicipal}
                onChange={(v) => update("aliquotaIssMunicipal", v)}
              />
            </InputRow>
            <InputRow label="ICMS médio do estado">
              <PctInput
                value={state.aliquotaIcmsEstadual}
                onChange={(v) => update("aliquotaIcmsEstadual", v)}
              />
            </InputRow>
          </div>
          <div className="space-y-1">
            {resultado.porFora.iss > 0 && (
              <ResultRow label="ISS devido ao município" value={fmt(resultado.porFora.iss)} />
            )}
            {resultado.porFora.icms > 0 && (
              <ResultRow label="ICMS devido ao estado" value={fmt(resultado.porFora.icms)} />
            )}
            <ResultRow
              label="DAS + ICMS/ISS por fora"
              value={fmt(resultado.dasAjustado + resultado.porFora.total)}
              highlight
            />
          </div>
          {resultado.porFora.total === 0 && (
            <div className="flex items-start gap-2 text-xs text-orange-800">
              <AlertTriangle size={13} className="shrink-0 mt-0.5" />
              <span>
                Alíquotas não informadas: o ICMS/ISS por fora está entrando como R$ 0,00 e a
                comparação entre regimes fica otimista a favor do Simples.
              </span>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
