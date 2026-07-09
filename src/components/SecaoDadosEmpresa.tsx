import { Section, InputRow, CampoImportado } from "./ui";
import type { Anexo } from "../lib/calculos";
import type { SimuladorState } from "../hooks/useSimulador";

interface Props {
  state: SimuladorState;
  mesesAtividade: number;
  update: <K extends keyof SimuladorState>(key: K, value: SimuladorState[K]) => void;
  isImportado: (chave: string) => boolean;
}

export function SecaoDadosEmpresa({ state, mesesAtividade, update, isImportado }: Props) {
  return (
    <Section number={1} title="Dados da Empresa">
      <InputRow label="Anexo do Simples Nacional">
        <CampoImportado imported={isImportado("anexo")}>
          <select
            value={state.anexo}
            onChange={(e) => update("anexo", e.target.value as Anexo)}
            className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="I">Anexo I — Comércio</option>
            <option value="II">Anexo II — Indústria</option>
            <option value="III">Anexo III — Serviços (Fator R ou geral)</option>
            <option value="IV">Anexo IV — Serviços (construção, vigilância, etc.)</option>
            <option value="V">Anexo V — Serviços (intelectuais)</option>
          </select>
        </CampoImportado>
      </InputRow>
      <InputRow label="Data de início das atividades">
        <CampoImportado imported={isImportado("dataInicio")}>
          <input
            type="month"
            value={state.dataInicio}
            onChange={(e) => update("dataInicio", e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </CampoImportado>
      </InputRow>
      <InputRow label="Mês/ano de referência (competência do DAS)">
        <CampoImportado imported={isImportado("mesReferencia")}>
          <input
            type="month"
            value={state.mesReferencia}
            onChange={(e) => update("mesReferencia", e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </CampoImportado>
      </InputRow>
      <div className="bg-green-100 rounded px-3 py-2 text-sm text-green-800 font-semibold">
        Meses em atividade (considerados): <span className="font-mono">{mesesAtividade}</span>
        {mesesAtividade < 12 && (
          <span className="ml-2 font-normal text-green-700">
            (empresa com menos de 12 meses — RBT12 será proporcionalizado)
          </span>
        )}
      </div>
    </Section>
  );
}
