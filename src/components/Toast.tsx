import { useEffect } from "react";
import { CheckCircle, AlertCircle, X } from "lucide-react";

interface Props {
  mensagem: string;
  tipo?: "sucesso" | "erro";
  onFechar: () => void;
  duracaoMs?: number;
}

export function Toast({ mensagem, tipo = "sucesso", onFechar, duracaoMs = 3000 }: Props) {
  useEffect(() => {
    const t = setTimeout(onFechar, duracaoMs);
    return () => clearTimeout(t);
  }, [onFechar, duracaoMs]);

  return (
    <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-sm font-medium max-w-sm w-full ${
      tipo === "sucesso" ? "bg-green-700 text-white" : "bg-red-600 text-white"
    }`}>
      {tipo === "sucesso" ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
      <span className="flex-1">{mensagem}</span>
      <button onClick={onFechar} aria-label="Fechar">
        <X size={16} className="opacity-70 hover:opacity-100" />
      </button>
    </div>
  );
}
