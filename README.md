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

## Integra Contador (Serpro/RFB)

O simulador importa os dados reais da declaração PGDAS-D do cliente e confere o
próprio cálculo contra o da Receita Federal — seção **"Integra Contador — dados
reais e conferência"**.

A API do Serpro exige mTLS com certificado e-CNPJ A1 e OAuth2, que o navegador não
faz. Quem fala com a API é a ponte do projeto **Integra Contador**, que grava um
"Pacote Simulador" (JSON):

```bash
# no projeto Integra Contador
python ponte_simulador.py exportar --cnpj 00.000.000/0000-00
python ponte_simulador.py servir          # 127.0.0.1:8765
```

No simulador: *Buscar pacotes* (lê a ponte local) ou *Abrir pacote (.json)*.
Nenhum certificado, senha ou token passa pelo navegador.

Documentação: `docs/11_simulador_sn.md` no projeto Integra Contador.

## Fidelidade ao PGDAS-D

O motor de cálculo em `src/lib/calculosOficiais.ts` segue a Resolução CGSN nº
140/2018 e o Manual do PGDAS-D, inclusive nos pontos em que a tabela dos anexos
sozinha engana:

- teto de 5% do ISS com redistribuição do excedente aos federais (art. 21, III, "a");
- na 6ª faixa com o sublimite não excedido, o ICMS/ISS é calculado pela fórmula da
  5ª faixa e **somado** à alíquota da 6ª (art. 21, III, "b");
- segregação da receita do mês em P1/P2/P3 quando a RBA passa do sublimite ou do
  limite (art. 24);
- limite e sublimite medidos pela RBA/RBAA, não pela RBT12 (art. 12);
- Fator "r" truncado em 2 casas, sem arredondar (Manual, item 8.2.1);
- FS12 com FGTS e CPP recolhidos (art. 26, § 1º);
- RBT12 de início de atividade pela média dos meses anteriores × 12 (art. 22, § 3º).

Os testes em `src/lib/calculosOficiais.test.ts` reproduzem o Exemplo 8 do manual
oficial centavo a centavo. Detalhes e o antes/depois de cada ponto:
`docs/12_calculo_simples_nacional.md` no projeto Integra Contador.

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
