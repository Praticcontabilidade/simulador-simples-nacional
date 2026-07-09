import type { ReactNode, ChangeEvent } from "react";
import { Cloud } from "lucide-react";

/**
 * Envolve um campo para exibir um pequeno indicador de "preenchido por
 * importação" (PDF). O indicador some assim que o valor é editado
 * manualmente (ver useSimulador.isImportado / limparMarca).
 */
export function CampoImportado({ imported, children }: { imported?: boolean; children: ReactNode }) {
  if (!imported) return <>{children}</>;
  return (
    <div className="relative w-full">
      {children}
      <span
        className="absolute -top-1.5 -right-1.5 bg-blue-600 text-white rounded-full p-0.5 shadow z-10 flex items-center justify-center pointer-events-none"
        title="Preenchido automaticamente por importação"
      >
        <Cloud size={10} strokeWidth={3} />
      </span>
    </div>
  );
}

export function SectionHeader({ number, title }: { number: number; title: string }) {
  return (
    <div className="bg-blue-900 text-white px-4 py-2 rounded-t-lg flex items-center gap-2">
      <span className="bg-blue-700 text-white text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full shrink-0">
        {number}
      </span>
      <span className="font-semibold text-sm uppercase tracking-wide">{title}</span>
    </div>
  );
}

export function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-blue-200 shadow-sm overflow-hidden mb-4">
      <SectionHeader number={number} title={title} />
      <div className="p-4 bg-white space-y-3">{children}</div>
    </div>
  );
}

export function InputRow({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
      <label className="text-sm font-medium text-gray-700 sm:w-64 shrink-0">
        {label}
        {hint && <span className="block text-xs text-gray-400 font-normal">{hint}</span>}
      </label>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function formatarMoedaDigitada(valor: number): string {
  if (!valor) return "";
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function InputMoney({
  value,
  onChange,
  placeholder,
  compact,
}: {
  value: number;
  onChange: (v: number) => void;
  placeholder?: string;
  compact?: boolean;
}) {
  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    // Máscara de moeda: mantém apenas dígitos e trata como centavos
    const digitos = e.target.value.replace(/\D/g, "");
    onChange(digitos ? parseInt(digitos, 10) / 100 : 0);
  }

  return (
    <div className="relative w-full">
      <span className={`absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 ${compact ? "text-xs" : "text-sm"}`}>
        R$
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={formatarMoedaDigitada(value)}
        placeholder={placeholder ?? "0,00"}
        onChange={handleChange}
        className={`w-full border border-gray-300 rounded bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400 text-right ${
          compact ? "pl-7 pr-2 py-1 text-sm" : "pl-9 pr-3 py-1.5 text-sm"
        }`}
      />
    </div>
  );
}

export function ResultRow({ label, value, highlight, bold }: { label: string; value: string; highlight?: boolean; bold?: boolean }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-3 py-1.5 rounded text-sm ${
        highlight ? "bg-green-100 font-semibold" : bold ? "bg-gray-50 font-medium" : ""
      }`}
    >
      <span className={`text-gray-700 ${bold ? "font-semibold" : ""}`}>{label}</span>
      <span className={`${highlight ? "text-green-800" : "text-gray-900"} font-mono`}>{value}</span>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <div
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${checked ? "bg-blue-600" : "bg-gray-300"}`}
      >
        <div
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </div>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
}

export function fmt(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function fmtPct(value: number): string {
  return (value * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + "%";
}
