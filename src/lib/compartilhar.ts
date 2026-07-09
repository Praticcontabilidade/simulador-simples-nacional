import type { SimuladorState } from "../hooks/useSimulador";
import type { StateLP } from "../hooks/useSimuladorLP";

export interface DadosCompartilhados {
  simState: SimuladorState;
  stateLP: StateLP;
}

function utf8ToBase64(str: string): string {
  if (typeof window !== "undefined" && typeof btoa === "function") {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary);
  }
  return Buffer.from(str, "utf-8").toString("base64");
}

function base64ToUtf8(b64: string): string {
  if (typeof window !== "undefined" && typeof atob === "function") {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, "base64").toString("utf-8");
}

/** Codifica os dados da simulação em uma string base64 (URL-safe via encodeURIComponent no chamador). */
export function codificarDados(dados: DadosCompartilhados): string {
  return utf8ToBase64(JSON.stringify(dados));
}

/** Decodifica a string base64 de volta para os dados da simulação. Retorna null se inválida/corrompida. */
export function decodificarDados(codificado: string): DadosCompartilhados | null {
  try {
    const json = base64ToUtf8(codificado);
    const dados = JSON.parse(json);
    if (
      dados &&
      typeof dados === "object" &&
      dados.simState &&
      typeof dados.simState === "object" &&
      dados.stateLP &&
      typeof dados.stateLP === "object"
    ) {
      return dados as DadosCompartilhados;
    }
    return null;
  } catch {
    return null;
  }
}

/** Gera a URL completa e compartilhável para a simulação atual (dados codificados no hash). */
export function gerarLinkCompartilhavel(simState: SimuladorState, stateLP: StateLP): string {
  const codigo = encodeURIComponent(codificarDados({ simState, stateLP }));
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = `s=${codigo}`;
  return url.toString();
}

/** Lê e decodifica os dados compartilhados presentes na URL atual, se houver. */
export function extrairDadosDaURL(): DadosCompartilhados | null {
  const hash = window.location.hash;
  const match = hash.match(/#s=(.+)/);
  if (!match) return null;
  try {
    return decodificarDados(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}
