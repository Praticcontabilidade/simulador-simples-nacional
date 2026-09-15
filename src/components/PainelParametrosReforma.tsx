import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw, FlaskConical } from "lucide-react";
import type { Anexo, ParametrosReforma } from "../lib/calculosReformaHibrido";
import { InputMoney } from "./ui";

const ANEXOS: Anexo[] = ["I", "II", "III", "IV", "V"];

const ROTULO_ANEXO: Record<Anexo, string> = {
  I: "Anexo I — Comércio",
  II: "Anexo II — Indústria",
  III: "Anexo III — Serviços (Fator R ou geral)",
  IV: "Anexo IV — Serviços (construção, vigilância, etc.)",
  V: "Anexo V — Serviços (intelectuais)",
};

/** Campo de percentual: guarda fração (0..1) e edita em pontos percentuais. */
function CampoPercentual({
  label,
  hint,
  value,
  onChange,
  max = 100,
  step = 0.1,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (fracao: number) => void;
  max?: number;
  step?: number;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
      <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0">
        {label}
        {hint && <span className="block text-xs text-gray-400 font-normal">{hint}</span>}
      </label>
      <div className="relative flex-1">
        <input
          type="number"
          min={0}
          max={max}
          step={step}
          value={Number((value * 100).toFixed(4))}
          onChange={(e) => onChange((parseFloat(e.target.value) || 0) / 100)}
          className="w-full border border-gray-300 rounded pl-3 pr-7 py-1.5 text-sm bg-yellow-50 text-right focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
      </div>
    </div>
  );
}

interface Props {
  parametros: ParametrosReforma;
  updateParametro: <K extends keyof ParametrosReforma>(key: K, value: ParametrosReforma[K]) => void;
  updateFracaoAnexo: (anexo: Anexo, value: number) => void;
  restaurarParametros: () => void;
  /** Abre o painel ja expandido e rola ate ele — usado pelo atalho da tela principal. */
  iniciarAberto?: boolean;
}

export function PainelParametrosReforma({
  parametros,
  updateParametro,
  updateFracaoAnexo,
  restaurarParametros,
  iniciarAberto = false,
}: Props) {
  const [aberto, setAberto] = useState(iniciarAberto);
  const [confirmarRestaurar, setConfirmarRestaurar] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Quem chega pelo atalho da tela principal ja cai com a secao aberta e visivel.
  useEffect(() => {
    if (iniciarAberto) {
      containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [iniciarAberto]);

  return (
    <div
      ref={containerRef}
      className="rounded-lg border border-teal-200 shadow-sm overflow-hidden mb-4 bg-white scroll-mt-4"
    >
      <button
        onClick={() => setAberto((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-2 bg-teal-800 text-white text-left hover:bg-teal-700 transition-colors"
      >
        {aberto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span className="font-semibold text-sm uppercase tracking-wide flex-1">
          Parâmetros da simulação (editáveis)
        </span>
        <span className="text-teal-300 text-xs font-mono">versão {parametros.versao}</span>
      </button>

      {aberto && (
        <div className="p-4 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs text-amber-800 flex items-start gap-2">
            <FlaskConical size={15} className="shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                As alíquotas de referência do IVA dual são ESTIMATIVAS de transição.
              </p>
              {parametros.observacoes.map((obs, i) => (
                <p key={i}>• {obs}</p>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Alíquotas de referência (estimativas de transição)
            </p>
            <CampoPercentual
              label="Alíquota de referência do IBS"
              hint="Estimativa — substituir pelo percentual oficial"
              value={parametros.aliquotaIBS}
              onChange={(v) => updateParametro("aliquotaIBS", v)}
              max={40}
            />
            <CampoPercentual
              label="Alíquota de referência da CBS"
              hint="Estimativa — substituir pelo percentual oficial"
              value={parametros.aliquotaCBS}
              onChange={(v) => updateParametro("aliquotaCBS", v)}
              max={40}
            />
            <div className="bg-teal-50 border border-teal-100 rounded px-3 py-1.5 text-xs text-teal-800">
              Alíquota total de referência (IBS + CBS):{" "}
              <span className="font-mono font-semibold">
                {((parametros.aliquotaIBS + parametros.aliquotaCBS) * 100).toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                %
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Premissas da comparação
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0">
                Custo de conformidade mensal
                <span className="block text-xs text-gray-400 font-normal">
                  Escrituração e apuração no regime regular
                </span>
              </label>
              <div className="flex-1">
                <InputMoney
                  value={parametros.custoConformidadeMensal}
                  onChange={(v) => updateParametro("custoConformidadeMensal", v)}
                />
              </div>
            </div>
            <CampoPercentual
              label="Captura do crédito na negociação"
              hint="Parcela do crédito extra que vira preço/margem para a empresa"
              value={parametros.percentualCapturaCredito}
              onChange={(v) => updateParametro("percentualCapturaCredito", v)}
            />
            <CampoPercentual
              label="Faixa de indiferença (limítrofe)"
              hint="Tolerância sobre a carga do DAS para classificar como limítrofe"
              value={parametros.faixaLimitrofe}
              onChange={(v) => updateParametro("faixaLimitrofe", v)}
              max={50}
            />
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <label className="text-sm font-medium text-gray-700 sm:w-72 shrink-0">
                Limite do IBS dentro do Simples
                <span className="block text-xs text-gray-400 font-normal">
                  RBT12 acima disso exige avaliar o regime regular pleno
                </span>
              </label>
              <div className="flex-1">
                <InputMoney
                  value={parametros.limiteIbsDentroDoSimples}
                  onChange={(v) => updateParametro("limiteIbsDentroDoSimples", v)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Fração do DAS correspondente a IBS + CBS, por anexo
            </p>
            <p className="text-xs text-gray-400 -mt-1">
              Parcela do DAS relativa ao antigo ICMS/ISS (→ IBS) somada a PIS/COFINS (→ CBS).
              Valores estimados e editáveis.
            </p>
            {ANEXOS.map((a) => (
              <CampoPercentual
                key={a}
                label={ROTULO_ANEXO[a]}
                value={parametros.fracaoIbsCbsNoDAS[a]}
                onChange={(v) => updateFracaoAnexo(a, v)}
              />
            ))}
          </div>

          <div className="pt-2 border-t border-gray-100 flex items-center gap-2 flex-wrap">
            {confirmarRestaurar ? (
              <>
                <button
                  onClick={() => {
                    restaurarParametros();
                    setConfirmarRestaurar(false);
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white text-sm px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Confirmar — restaurar padrões
                </button>
                <button
                  onClick={() => setConfirmarRestaurar(false)}
                  className="border border-gray-300 text-gray-600 text-sm px-4 py-2 rounded-lg"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                onClick={() => setConfirmarRestaurar(true)}
                className="flex items-center gap-1.5 border border-teal-300 text-teal-700 hover:bg-teal-50 text-sm px-3 py-1.5 rounded-lg transition-colors"
              >
                <RotateCcw size={15} />
                Restaurar padrões
              </button>
            )}
            <span className="text-xs text-gray-400">
              As edições ficam salvas neste navegador.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
