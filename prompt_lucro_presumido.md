# Prompt para o Claude Code - Adicionar comparativo com o Lucro Presumido

Quero evoluir o simulador atual (Simples Nacional) para incluir um COMPARATIVO com o regime de Lucro Presumido, usando os mesmos dados de entrada (faturamento, pró-labore, funcionários) já preenchidos pelo usuário na simulação do Simples.

Vou te passar um arquivo `parametros-lucro-presumido.json` com os parâmetros oficiais (percentuais de presunção por atividade, alíquotas de IRPJ/CSLL/PIS/COFINS, encargos sobre folha/pró-labore). Coloque esse arquivo na raiz do projeto e use-o como fonte dos dados - não invente valores.

## O que adicionar

### 1. Nova seção "Comparativo: Lucro Presumido" (após o resumo do Simples Nacional)

Reaproveitar os seguintes dados já preenchidos na simulação do Simples:
- Faturamento do mês de referência
- Pró-labore (se houver) e seu valor
- Funcionários CLT (quantidade e folha bruta, se houver)

Novos inputs específicos do Lucro Presumido:
- **Tipo de atividade** (select, usando as chaves de `atividades` do JSON: comercioIndustria, servicosGeral, transportePassageiros, transporteCargas, revendaCombustiveis, servicosHospitalares) - mostrar o `label` de cada uma no select
- **Alíquota de ICMS** (%) - aplicável apenas se o tipo de atividade envolver venda de mercadorias (comercioIndustria, revendaCombustiveis, transporteCargas) - input numérico, padrão 0%
- **Alíquota de ISS** (%) - aplicável apenas se o tipo de atividade for de serviços (servicosGeral, transportePassageiros, servicosHospitalares) - input numérico, padrão 0% (varia por município, 2% a 5%)

### 2. Cálculos do Lucro Presumido (criar `src/lib/calculosLucroPresumido.ts`, funções puras testáveis)

- **Base de presunção IRPJ** = faturamento do mês × `presuncaoIRPJ` da atividade selecionada
- **Base de presunção CSLL** = faturamento do mês × `presuncaoCSLL` da atividade selecionada
- **IRPJ** = (base de presunção IRPJ × `irpj.aliquota`) + adicional, onde:
  - adicional = MAX(0, base de presunção IRPJ - `irpj.limiteMensalAdicional`) × `irpj.adicional`
- **CSLL** = base de presunção CSLL × `csll.aliquota`
- **PIS** = faturamento do mês × `pisCumulativo`
- **COFINS** = faturamento do mês × `cofinsCumulativo`
- **ICMS** = faturamento do mês × (alíquota de ICMS informada / 100), se aplicável à atividade, senão 0
- **ISS** = faturamento do mês × (alíquota de ISS informada / 100), se aplicável à atividade, senão 0

#### Encargos sobre pró-labore (se houver pró-labore, reaproveitando o valor da seção 8 do Simples):
- INSS do sócio (11%) = mesma lógica já usada no simulador do Simples (piso/teto)
- CPP Patronal sobre pró-labore (20%) = pró-labore × `encargosFolhaEProlabore.cppPatronal` (SEMPRE, diferente do Simples - no Presumido não há isenção)
- Pró-labore líquido = pró-labore - INSS do sócio

#### Encargos sobre folha de funcionários (se houver, reaproveitando os dados da seção 9 do Simples):
- FGTS (8%) = folha × `encargosFolhaEProlabore.fgts`
- CPP Patronal sobre a folha (20%) = folha × `encargosFolhaEProlabore.cppPatronal` (SEMPRE)
- RAT + Outras Entidades = folha × (`encargosFolhaEProlabore.rat` + `encargosFolhaEProlabore.outrasEntidades`) (SEMPRE)

### 3. Resumo do Lucro Presumido (mesmo padrão visual do resumo do Simples)

- Tabela com IRPJ, CSLL, PIS, COFINS, ICMS, ISS (cada um com seu valor)
- TOTAL de tributos federais/estaduais/municipais sobre o faturamento
- + CPP patronal sobre pró-labore (se houver)
- + Total de encargos sobre funcionários (FGTS + CPP + RAT/Outras, se houver)
- = TOTAL DE TRIBUTOS E ENCARGOS NO MÊS (Lucro Presumido)
- Carga tributária efetiva (Lucro Presumido) = TOTAL / faturamento do mês
- Pró-labore líquido do sócio (referência)

### 4. Quadro comparativo final (lado a lado)

Criar uma tabela/cards comparando, lado a lado:
| | Simples Nacional | Lucro Presumido |
|---|---|---|
| Total de tributos e encargos no mês | ... | ... |
| Carga tributária efetiva | ... | ... |
| Pró-labore líquido do sócio | ... | ... |

- Destacar visualmente (ex: borda verde ou ícone) qual dos dois regimes resulta em MENOR custo tributário total no mês
- Adicionar um texto de alerta: "Esta comparação considera apenas o mês de referência informado. A decisão entre regimes deve considerar também a média anual de faturamento, sazonalidade, limites de receita (R$ 4,8 milhões/ano para o Simples e R$ 78 milhões/ano para o Lucro Presumido), obrigações acessórias e apuração trimestral oficial do IRPJ/CSLL no Lucro Presumido."

## Requisitos técnicos

1. Use o arquivo `parametros-lucro-presumido.json` (vou colocar na raiz do projeto) como fonte dos percentuais - importe-o como módulo JSON.
2. Crie `src/lib/calculosLucroPresumido.ts` com funções puras (sem JSX), seguindo o mesmo padrão de `src/lib/calculos.ts` já existente.
3. Escreva testes unitários (Vitest) para `calculosLucroPresumido.ts`, cobrindo:
   - Cálculo de IRPJ com e sem incidência do adicional de 10%
   - Cálculo de CSLL, PIS, COFINS para diferentes atividades
   - Cálculo de ICMS/ISS apenas quando aplicável à atividade selecionada
   - Encargos sobre pró-labore e folha (sempre incidem, diferente do Simples)
   - Cálculo do total e da carga tributária efetiva
4. Mantenha o padrão visual já existente (seções coloridas, inputs em amarelo, resultados em verde) - a nova seção de comparativo deve ter um destaque visual próprio (ex: cabeçalho em outra cor, como roxo ou laranja, para diferenciar do restante).
5. Rode `npm run build` e `npm run test` ao final e corrija qualquer erro até passarem sem falhas.
6. Faça commit e push para o repositório GitHub já conectado ao Netlify, para que o site publicado seja atualizado automaticamente.

Ao final, me dê um resumo do que foi adicionado e confirme que build, testes e o push para o GitHub foram concluídos com sucesso.
