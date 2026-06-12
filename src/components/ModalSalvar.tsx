import { useState } from "react";
import { Save, X } from "lucide-react";

interface Props {
  nomeEmpresa: string;
  onSalvar: (nomeSimulacao: string) => void;
  onFechar: () => void;
}

function fmtDataHora(date: Date): string {
  return date.toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function ModalSalvar({ nomeEmpresa, onSalvar, onFechar }: Props) {
  const [nome, setNome] = useState("");
  const agora = new Date();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nome.trim()) onSalvar(nome.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 relative">
        <button
          onClick={onFechar}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
          aria-label="Fechar"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <Save size={20} className="text-blue-700" />
          <h2 className="text-lg font-bold text-gray-800">Salvar simulação</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nome da simulação
            </label>
            <input
              autoFocus
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Cenário com 2 funcionários"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <div className="bg-gray-50 rounded px-3 py-2 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Empresa / Cliente</span>
              <span className="font-medium text-gray-800">{nomeEmpresa || "(sem nome)"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Data / hora</span>
              <span className="font-mono text-gray-700">{fmtDataHora(agora)}</span>
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={onFechar}
              className="px-4 py-2 text-sm rounded border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!nome.trim()}
              className="px-4 py-2 text-sm rounded bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Save size={15} />
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
