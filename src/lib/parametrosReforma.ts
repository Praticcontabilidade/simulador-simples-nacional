import { parametrosReformaPadrao, type ParametrosReforma } from "./calculosReformaHibrido";

const STORAGE_KEY = "simulador-sn:parametros-reforma";

/**
 * Mescla o que estiver salvo com os padrões do JSON, para que parâmetros
 * novos (adicionados depois de o usuário ter salvo suas edições) apareçam
 * com o valor padrão em vez de ficarem indefinidos.
 */
function mesclarComPadrao(salvo: Partial<ParametrosReforma>): ParametrosReforma {
  return {
    ...parametrosReformaPadrao,
    ...salvo,
    fracaoIbsCbsNoDAS: {
      ...parametrosReformaPadrao.fracaoIbsCbsNoDAS,
      ...(salvo.fracaoIbsCbsNoDAS ?? {}),
    },
    observacoes: parametrosReformaPadrao.observacoes,
  };
}

export function carregarParametrosReforma(): ParametrosReforma {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return parametrosReformaPadrao;
    return mesclarComPadrao(JSON.parse(raw) as Partial<ParametrosReforma>);
  } catch {
    return parametrosReformaPadrao;
  }
}

export function salvarParametrosReforma(parametros: ParametrosReforma): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parametros));
}

export function restaurarParametrosReformaPadrao(): ParametrosReforma {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage indisponível — segue com os padrões em memória */
  }
  return parametrosReformaPadrao;
}
