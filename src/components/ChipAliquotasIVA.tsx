import { Scale, Pencil } from "lucide-react";
import { aliquotaReferenciaIVA, type ParametrosReforma } from "../lib/calculosReformaHibrido";

function pct(fracao: number): string {
  return (
    (fracao * 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    }) + "%"
  );
}

interface Props {
  parametros: ParametrosReforma;
  /** Abre o módulo Reforma com os parâmetros já expandidos. */
  onEditar: () => void;
}

/**
 * Atalho somente-leitura: mostra as aliquotas de referencia do IVA que estao
 * valendo agora e leva direto ao unico lugar onde elas sao editadas, no painel
 * de parametros do modulo Reforma. Nao ha campo editavel aqui de proposito —
 * um segundo formulario poderia dessincronizar da fonte de verdade.
 */
export function ChipAliquotasIVA({ parametros, onEditar }: Props) {
  const total = aliquotaReferenciaIVA(parametros);

  return (
    <button
      type="button"
      onClick={onEditar}
      title="Editar as alíquotas de referência no módulo Reforma"
      className="w-full flex items-center gap-2 bg-teal-50 border border-teal-200 hover:bg-teal-100 hover:border-teal-300 rounded-lg px-3 py-2 mb-4 text-left transition-colors group"
    >
      <Scale size={16} className="text-teal-700 shrink-0" />
      <span className="text-xs text-teal-900 flex-1 min-w-0">
        <span className="font-semibold">Alíquotas de referência do IVA:</span>{" "}
        <span className="font-mono">IBS {pct(parametros.aliquotaIBS)}</span> +{" "}
        <span className="font-mono">CBS {pct(parametros.aliquotaCBS)}</span> ={" "}
        <span className="font-mono font-bold">{pct(total)}</span>
      </span>
      <span className="flex items-center gap-1 text-xs text-teal-700 group-hover:text-teal-900 shrink-0">
        <Pencil size={12} />
        editar
      </span>
    </button>
  );
}
