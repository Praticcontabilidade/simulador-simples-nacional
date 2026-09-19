import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "../../tabelas-simples-nacional.json": resolve(
        __dirname,
        "tabelas-simples-nacional.json"
      ),
      "../../parametros-lucro-presumido.json": resolve(
        __dirname,
        "parametros-lucro-presumido.json"
      ),
      "../../parametros-lucro-real.json": resolve(
        __dirname,
        "parametros-lucro-real.json"
      ),
      "../../parametros-reforma.json": resolve(__dirname, "parametros-reforma.json"),
      "../../parametros-irrf.json": resolve(__dirname, "parametros-irrf.json"),
    },
  },
});
