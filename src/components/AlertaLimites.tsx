import { AlertTriangle, XCircle } from "lucide-react";
import { fmt } from "./ui";
import { LIMITE_SIMPLES, type AlertaLimite } from "../lib/calculos";

interface Props {
  alerta: AlertaLimite;
  /**
   * Receita bruta acumulada no ano-calendário em curso, incluindo o mês. É o
   * parâmetro de limite e sublimite (art. 12 da Res. CGSN 140/2018 e nota 1 do
   * item 4.3 das Perguntas e Respostas) — não a RBT12, que só define a faixa.
   */
  rba: number;
}

export function AlertaLimites({ alerta, rba }: Props) {
  if (alerta.nivel === "ok") return null;

  const cores = {
    atencao: { bg: "bg-yellow-50 border-yellow-300", texto: "text-yellow-800", barra: "bg-yellow-400" },
    sublimite: { bg: "bg-orange-50 border-orange-300", texto: "text-orange-800", barra: "bg-orange-500" },
    excedido: { bg: "bg-red-50 border-red-400", texto: "text-red-800", barra: "bg-red-600" },
  }[alerta.nivel];

  const pctBarra = Math.min(alerta.percentualLimite * 100, 100);

  return (
    <div className={`rounded-lg border-2 px-4 py-3 mb-4 ${cores.bg}`}>
      <div className={`flex items-start gap-2 text-sm font-medium ${cores.texto}`}>
        {alerta.nivel === "excedido" ? (
          <XCircle size={18} className="shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        )}
        <span>{alerta.mensagem}</span>
      </div>
      <div className="mt-2">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Receita acumulada no ano (RBA): {fmt(rba)}</span>
          <span>Limite: {fmt(LIMITE_SIMPLES)} ({(alerta.percentualLimite * 100).toFixed(1)}%)</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div className={`h-2 rounded-full ${cores.barra}`} style={{ width: `${pctBarra}%` }} />
        </div>
      </div>
    </div>
  );
}
