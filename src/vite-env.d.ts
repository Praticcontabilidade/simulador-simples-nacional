/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" quando o simulador é publicado dentro do sistema da Pratic (mesmo endereço e login do monitor). */
  readonly VITE_NO_SERVIDOR?: string;
}
