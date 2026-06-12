# Simulador de Tributação — Simples Nacional

Aplicação web para simulação do DAS e encargos trabalhistas no Simples Nacional (Anexos I a V), replicando a lógica da planilha Excel de referência.

## Requisitos

- [Node.js](https://nodejs.org/) v18 ou superior
- npm (instalado junto com o Node.js)

## Instalação

```bash
cd simulador-sn
npm install
```

## Rodar localmente

```bash
npm run dev
```

O Vite exibirá dois endereços:

```
  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

## Acessar de outro computador na mesma rede

Use o endereço **Network** exibido pelo Vite (ex: `http://192.168.1.100:5173/`) em qualquer dispositivo conectado à mesma rede Wi-Fi ou cabo.

O servidor está configurado com `host: true` no `vite.config.ts`, o que permite conexões externas automaticamente.

## Rodar os testes

```bash
npm run test
```

Executa 37 testes unitários cobrindo:
- Cálculo de meses em atividade
- Proporcionalização do RBT12
- Identificação de faixa de enquadramento
- Cálculo de alíquota efetiva e DAS bruto
- Repartição dos tributos
- Retenções e deduções do DAS
- INSS do sócio (piso/teto)
- CPP Patronal, RAT e FGTS (apenas Anexo IV)

## Build de produção

```bash
npm run build
```

Os arquivos otimizados serão gerados em `dist/`.

## Servir o build de produção

```bash
npm run preview -- --host
```

---

> ⚠️ **Ferramenta de simulação** — não substitui orientação contábil profissional.
