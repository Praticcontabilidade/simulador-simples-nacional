import {
  REGIMES_CREDITO,
  type RegimeAtual,
  type ResultadoCreditos,
} from "../lib/calculosCreditos";
import type { StateCreditos } from "../hooks/useSimuladorCreditos";
import { fmt, fmtPct, InputMoney } from "./ui";

interface Props {
  stateCreditos: StateCreditos;
  resultado: ResultadoCreditos;
  updateRegimeCreditos: (regime: RegimeAtual) => void;
  updateDespesa: (idCategoria: string, valor: number) => void;
  updateCreditavel: (idCategoria: string, creditavel: boolean) => void;
  marcarTodasCreditaveis: (creditavel: boolean) => void;
  restaurarCreditaveisPadrao: () => void;
}

export function SecaoCreditos({
  stateCreditos,
  resultado,
  updateRegimeCreditos,
  updateDespesa,
  updateCreditavel,
  marcarTodasCreditaveis,
  restaurarCreditaveisPadrao,
}: Props) {
  const infoRegime = REGIMES_CREDITO[stateCreditos.regimeAtual];
  // So no Lucro Real a marcacao muda o resultado: nos demais o credito e sempre zero.
  const editavel = stateCreditos.regimeAtual === "real";

  return (
    <div className="rounded-lg border-2 border-teal-400 shadow-md overflow-hidden mb-4">
      <div className="bg-teal-600 text-white px-4 py-3 flex items-center gap-2">
        <span className="text-lg">🧾</span>
        <span className="font-bold text-sm uppercase tracking-wide">
          Simulador de Créditos — Regime Atual × IVA (IBS/CBS)
        </span>
      </div>

      <div className="p-4 bg-white space-y-3">
        {/* Regime atual */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
          <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">
            Regime atual da empresa
            <span className="block text-xs text-gray-400 font-normal">
              Define quanto das despesas gera crédito hoje
            </span>
          </label>
          <select
            value={stateCreditos.regimeAtual}
            onChange={(e) => updateRegimeCreditos(e.target.value as RegimeAtual)}
            className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            {Object.entries(REGIMES_CREDITO).map(([key, info]) => (
              <option key={key} value={key}>{info.label}</option>
            ))}
          </select>
        </div>

        <div className="bg-teal-50 border border-teal-100 rounded px-3 py-2 text-xs text-teal-800 leading-relaxed">
          {infoRegime.nota}
        </div>

        {editavel && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-gray-500">Categorias que geram crédito hoje:</span>
            <button
              type="button"
              onClick={() => marcarTodasCreditaveis(true)}
              className="border border-teal-300 text-teal-700 hover:bg-teal-50 rounded px-2 py-1 transition-colors"
            >
              Marcar todas
            </button>
            <button
              type="button"
              onClick={() => marcarTodasCreditaveis(false)}
              className="border border-gray-300 text-gray-600 hover:bg-gray-50 rounded px-2 py-1 transition-colors"
            >
              Desmarcar todas
            </button>
            <button
              type="button"
              onClick={restaurarCreditaveisPadrao}
              className="border border-gray-300 text-gray-600 hover:bg-gray-50 rounded px-2 py-1 transition-colors"
            >
              Restaurar sugestão
            </button>
          </div>
        )}

        {/* Tabela editável de despesas */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[520px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-3 py-1.5 font-semibold text-gray-700">
                  Categoria de despesa
                </th>
                <th className="text-right px-3 py-1.5 font-semibold text-gray-700 w-40">
                  Despesa no mês
                </th>
                {editavel && (
                  <th className="text-center px-2 py-1.5 font-semibold text-gray-700 w-12" title="Gera crédito de PIS/COFINS hoje">
                    Créd.?
                  </th>
                )}
                <th className="text-right px-3 py-1.5 font-semibold text-gray-700">
                  Crédito hoje
                </th>
                <th className="text-right px-3 py-1.5 font-semibold text-gray-700">
                  Crédito no IVA
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.linhas.map((linha) => (
                <tr key={linha.categoria.id} className="border-t border-gray-100">
                  <td className="px-3 py-1 text-gray-700">{linha.categoria.label}</td>
                  <td className="px-2 py-1">
                    <InputMoney
                      compact
                      value={linha.valor}
                      onChange={(v) => updateDespesa(linha.categoria.id, v)}
                    />
                  </td>
                  {editavel && (
                    <td className="text-center px-2 py-1">
                      <input
                        type="checkbox"
                        checked={linha.creditavelHoje}
                        onChange={(e) => updateCreditavel(linha.categoria.id, e.target.checked)}
                        aria-label={`${linha.categoria.label} gera crédito hoje`}
                        className="w-4 h-4 accent-teal-600 cursor-pointer"
                      />
                    </td>
                  )}
                  <td className="text-right px-3 py-1 font-mono text-gray-600">
                    {fmt(linha.creditoHoje)}
                  </td>
                  <td className="text-right px-3 py-1 font-mono text-teal-700">
                    {fmt(linha.creditoIVA)}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                <td className="px-3 py-1.5 text-gray-800">Total</td>
                <td className="text-right px-3 py-1.5 font-mono text-gray-800">
                  {fmt(resultado.totalDespesas)}
                </td>
                {editavel && <td />}
                <td className="text-right px-3 py-1.5 font-mono text-gray-800">
                  {fmt(resultado.totalCreditoHoje)}
                </td>
                <td className="text-right px-3 py-1.5 font-mono text-teal-800">
                  {fmt(resultado.totalCreditoIVA)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-gray-400 leading-relaxed">
          Crédito hoje: {fmtPct(resultado.aliquotaCreditoHoje)} sobre as categorias creditáveis no
          regime selecionado. Crédito no IVA: {fmtPct(resultado.aliquotaIVA)} (IBS + CBS) sobre o
          valor informado de cada despesa — alíquota de referência vinda do painel de parâmetros do
          módulo Reforma.
          {editavel && " A coluna “Créd.?” vem pré-marcada com uma sugestão e pode ser ajustada por categoria."}
        </p>

        {/* Card de destaque */}
        <div className="rounded-lg border-2 border-green-500 bg-green-50 px-4 py-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div>
              <p className="text-sm font-bold text-green-900">Economia anual estimada</p>
              <p className="text-xs text-green-700">
                (crédito no IVA − crédito hoje) × 12 meses ·{" "}
                <span className="font-mono">{fmt(resultado.diferencaMensal)}</span> por mês
              </p>
            </div>
            <span className="font-mono font-bold text-2xl text-green-800 whitespace-nowrap">
              {fmt(resultado.economiaAnual)}
            </span>
          </div>
        </div>

        {/* Explicação da mudança de regra */}
        <div className="bg-blue-50 border border-blue-200 rounded px-4 py-3 text-xs text-blue-800 leading-relaxed">
          <p className="font-semibold mb-1">💡 O que muda na regra de crédito</p>
          <p>
            No sistema atual, poucas despesas geram crédito. Com o IVA (IBS/CBS), qualquer compra ou
            contratação de serviço com IBS/CBS destacado na nota gera crédito — incluindo serviços de
            TI, consultorias, frete e aluguel.
          </p>
        </div>

        <p className="text-[11px] text-gray-400 leading-relaxed">
          Estimativa simplificada para fins de comparação. As alíquotas do IVA são de transição e o
          direito ao crédito no regime atual depende do enquadramento de cada despesa como insumo
          (STJ, Tema 779) e da atividade da empresa.
        </p>
      </div>
    </div>
  );
}
