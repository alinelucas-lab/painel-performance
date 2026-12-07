# Painel Fechamento CIS — Documentação técnica e de processo

Este documento descreve como o **Painel Fechamento CIS** foi planejado, construído, publicado e evoluído.

- **Link público:** https://painel-fechamento-cis.vercel.app
- **Repositório GitHub:** https://github.com/alinelucas-lab/painel-performance
- **Projeto Vercel:** `dados11/painel-fechamento-cis`
- **Autor dos commits:** Aline Holanda Lucas `<alinelucas-lab@users.noreply.github.com>`

---

## 1. Objetivo do painel

Substituir o antigo painel em **Python** que:

- gerava uma imagem `.png`;
- salvava uma base local em Excel/pickle;
- fazia upload para o Google Drive;
- atualizava apenas a cada 10 minutos.

O novo painel é **web**, **atualiza ao abrir**, consulta o **Salesforce** em tempo real e mantém as metas e audiências vindas da planilha Google.

---

## 2. Visão geral da arquitetura

```text
Google Sheets (aba PITCH)
        |
        |  service account (GOOGLE_CREDENTIALS)
        v
Next.js API Route  ──►  lib/google.ts
        |
        |
Salesforce SOQL    ──►  lib/salesforce.ts
        |
        v
lib/painel.ts  ──►  agrupamentos, cálculos, regras de negócio
        |
        v
app/api/painel/route.ts  ──►  JSON sem cache
        |
        v
app/page.tsx  ──►  dashboard web (React + Recharts)
        |
        v
Vercel  ──►  https://painel-fechamento-cis.vercel.app
```

---

## 3. Estrutura do projeto

```text
painel-performance/
├── app/
│   ├── api/painel/route.ts      # API pública do painel
│   ├── layout.tsx               # Layout base e metadados
│   ├── page.tsx                 # Interface do painel
│   └── globals.css               # Estilos globais
├── lib/
│   ├── filtros.ts               # Filtros padrão e tipos
│   ├── google.ts                 # Leitura da aba PITCH
│   ├── painel.ts                # SOQL, regras e cálculos
│   └── salesforce.ts             # OAuth e consulta ao Salesforce
├── public/
│   └── logo.png                  # Logo oficial usada no cabeçalho
├── docs/
│   └── painel-fechamento-cis.md  # Esta documentação
├── README.md
├── package.json
├── next.config.ts
└── .env.local                    # Nunca commitar
```

---

## 4. Fontes de dados

### 4.1 Salesforce

Objeto principal:

- **`ItemPedidoCispay__c`** (itens do pedido)

Campos usados:

- `Id`
- `Venda__c`
- `Venda__r.Name`
- `CreatedDate`
- `Quantidade__c`
- `Valor__c`
- `ValorUnitario__c`
- `Produto__r.Name`
- `Promocao__r.Name`
- `PedidoCispay__r.Id`
- `PedidoCispay__r.Name`
- `PedidoCispay__r.CreatedDate`
- `PedidoCispay__r.ValorPago__c`
- `PedidoCispay__r.Status__c`
- `PedidoCispay__r.CurrencyIsoCode`
- `PedidoCispay__r.Unidade__r.Name`
- `PedidoCispay__r.Cliente__r.Id`
- `PedidoCispay__r.Cliente__r.Name`

Objeto de formas de pagamento:

- **`FormaPagamentoPedidoCispay__c`**

Campos usados:

- `Id`
- `Name`
- `Valor__c`
- `Status__c`
- `PaymentType__c`
- `PaymentMethod__c`
- `PedidoCispay__c`

O cashback é identificado por:

```sql
Name = 'Cashback'
AND Status__c = 'Pago'
```

---

### 4.2 Google Sheets

Planilha de metas e audiências:

- **ID:** `1qJD2HmyaZwgPKAPMrdluLpHLLL6gDikjHPF6ZUVe6nM`
- **Aba:** `PITCH`

Colunas usadas:

- `Produto`
- `Aud Aplicada`
- `Aud. Total`
- `Meta Fat ($)`
- `Meta Conversão`
- `Meta Vendas`

Autenticação:

- Service account em `GOOGLE_CREDENTIALS`
- Escopo: `https://www.googleapis.com/auth/spreadsheets.readonly`

---

## 5. Autenticação e segurança

### 5.1 Salesforce

Autenticação por **OAuth client credentials**:

- `SF_LOGIN_URL`
- `SF_CLIENT_ID`
- `SF_CLIENT_SECRET`

O token é reaproveitado por 30 minutos para evitar login a cada requisição.

### 5.2 Google Sheets

Autenticação por **service account**:

- `GOOGLE_CREDENTIALS`

A credencial é armazenada como **Secret** na Vercel e nunca commitada.

---

## 6. Filtros do painel

Os filtros são editáveis na tela e replicam as constantes do script Python original.

| Filtro | Finalidade |
| --- | --- |
| `dataInicio` | Início do período (horário de Brasília) |
| `dataFim` | Fim do período (horário de Brasília) |
| `promocao` | `LIKE` no nome da promoção |
| `curso` | `LIKE` no nome do produto |
| `excecaoCurso` | Exceção que entra fora da promoção principal |
| `limiteDentro` | Último dia considerado “dentro do evento” |
| `inicioPos` | Início do período pós-evento |
| `fimPos` | Fim do período pós-evento |

Valores padrão:

```text
dataInicio     = 2026-11-26
dataFim        = 2026-12-04
promocao       = %PITCH CIS 253%
curso          = %
excecaoCurso   = %FAMÍLIA VIEIRA EM ALTO MAR%
limiteDentro   = 2026-11-29
inicioPos      = 2026-11-30
fimPos         = 2026-12-04
```

---

## 7. Regras de negócio replicadas do script original

### 7.1 Filtro principal

```sql
PedidoCispay__r.CreatedDate >= dataInicio
AND PedidoCispay__r.CreatedDate <= dataFim
AND PedidoCispay__r.Status__c NOT IN ('Cancelado','Pendente')
AND (NOT Produto__r.Name LIKE '%LIVRO%')
AND PedidoCispay__r.ValorPago__c != 0
AND PedidoCispay__r.ValorPago__c != null
```

### 7.2 Promoção e exceção

```sql
(
    Produto__r.Name LIKE curso
    AND Promocao__r.Name LIKE promocao
    AND (NOT Promocao__r.Name LIKE '%UPGRADE%')
)
OR
(
    Produto__r.Name LIKE excecaoCurso
    AND PedidoCispay__r.CreatedDate <= limiteDentro
)
OR
(
    Produto__r.Name LIKE excecaoCurso
    AND PedidoCispay__r.CreatedDate >= inicioPos
    AND Promocao__r.Name LIKE promocao
    AND (NOT Promocao__r.Name LIKE '%UPGRADE%')
)
```

### 7.3 Conversão de moeda

| Moeda | Taxa |
| --- | ---: |
| BRL | 1 |
| USD | 5,66 |
| EUR | 6,15 |
| AOA | 0,004824561 |
| PYG | 0,0009184 |
| CRC | 0,011 |
| JPY | 0,032 |

---

## 8. Produtos mapeados

| Produto no painel | Termo de busca no Salesforce | Tipo |
| --- | --- | --- |
| LIVRÃO | `LIVR` | — |
| ME INTEGRAL | `MULHERES EXPERIENCE` | Integral |
| ME ENTRADA | `MULHERES EXPERIENCE` | Entrada |
| CIS MENTORING | `CIS MENTORING` | — |
| MÉTODO CIS GLOBAL | `GLOBAL`, `PASTOR` | — |
| REVOLUTION | `REVOLUTION` | — |
| BB ENTRADA | `BLACK BELT` | Entrada |
| BB INTEGRAL | `BLACK BELT` | Integral |
| NAVIO FAMÍLIA VIEIRA | `FAMILIA VIEIRA EM ALTO MAR` | — |

---

## 9. Regra de quantidade

A regra de quantidade é a mesma do painel original e foi mantida exatamente igual.

### 9.1 Produtos normais

Cada linha de pedido é somada normalmente pela quantidade do item.

### 9.2 NAVIO FAMÍLIA VIEIRA

Para o **NAVIO FAMÍLIA VIEIRA**, a contagem é **exclusiva por ID de pedido**:

- se o mesmo pedido aparecer mais de uma vez por causa de múltiplas formas de pagamento, **não soma novamente**;
- a contagem permanece **1 por pedido único**.

### 9.3 Exemplo

Se um pedido tem:

```text
Produto: NAVIO FAMÍLIA VIEIRA
Quantidade: 2
Formas de pagamento: Cashback + Cartão
```

o painel conta:

```text
2 (quantidade correta)
```

e não:

```text
4 (não duplica pelas formas de pagamento)
```

---

## 10. Audiência

### 10.1 Audiência geral

A audiência geral é **fixa** e vem da coluna `Aud. Total` da planilha.

Valor atual:

```text
11.389
```

A audiência geral **não é a soma** das audiências aplicadas por produto.

### 10.2 Audiência aplicada

A audiência aplicada por produto continua vindo da coluna `Aud Aplicada` da planilha.

Exemplos:

| Produto | Audiência aplicada |
| --- | ---: |
| LIVRÃO | 11.389 |
| ME INTEGRAL | 5.000 |
| ME ENTRADA | 5.000 |
| REVOLUTION | 5.000 |
| NAVIO FAMÍLIA VIEIRA | 11.389 |

---

## 11. Cashback

### 11.1 Origem

O cashback vem do objeto:

```text
FormaPagamentoPedidoCispay__c
```

Filtro aplicado:

```sql
Name = 'Cashback'
AND Status__c = 'Pago'
```

### 11.2 Cashback geral

O card **Cashback geral** mostra:

- total de cashback no período;
- percentual sobre o faturamento total;
- quantidade de pagamentos.

Exemplo atual:

```text
Cashback: R$ 568.114,33
Faturamento: R$ 9.491.274,49
Relevância: 5,99%
Pagamentos: 281
```

### 11.3 Ranking de produtos por cashback

Ao clicar no card, o painel abre um ranking de produtos por cashback.

Como o cashback é registrado **por pedido** e não por produto, o valor é distribuído entre os produtos do mesmo pedido proporcionalmente ao valor de cada item.

O ranking mostra:

- produto;
- quantidade;
- cashback;
- outros;
- total.

Exemplo:

| Produto | Cashback |
| --- | ---: |
| REVOLUTION | R$ 259.379,64 |
| LIVRO REVOLUTION - FATURAMENTO | R$ 103.800,23 |
| FORMAÇÃO INTERNACIONAL EM COACHING INTEGRAL SISTÊMICO | R$ 59.683,65 |
| INTELIGÊNCIA FINANCEIRA | R$ 58.570,64 |
| MÉTODO CIS GLOBAL - INTELIGÊNCIA EMOCIONAL | R$ 23.968,88 |

---

## 12. Interface do painel

### 12.1 Cabeçalho

- logo oficial;
- título **PAINEL FECHAMENTO CIS**;
- subtítulo com o evento atual;
- botão **Atualizar agora**;
- data/hora da última atualização.

### 12.2 Análise das vendas

Fica no topo e mostra insights automáticos:

- produto com maior faturamento;
- faturamento dentro e pós-evento;
- produtos abaixo da meta;
- conversão geral;
- cashback, quando aplicável.

### 12.3 Cards principais

- Faturamento total
- % da meta
- Volume de vendas
- Conversão geral
- Ticket médio
- Cashback geral

### 12.4 Resultado por produto

Tabela com:

- produto;
- volume;
- meta de faturamento;
- faturamento dentro do evento;
- faturamento pós-evento;
- faturamento total;
- % da meta;
- conversão.

### 12.5 Performance em faturamento

Rosca mostrando:

- realizado;
- faltante para a meta.

### 12.6 Ranking volume × conversão

Gráfico combinado com:

- barras: volume de vendas;
- linha: taxa de conversão.

### 12.7 Evolução diária

Gráfico com:

- faturamento dentro do evento;
- faturamento pós-evento;
- volume de vendas.

### 12.8 Unidades com maior faturamento

Tabela com:

- unidade;
- vendas;
- faturamento.

### 12.9 Ranking de produtos por cashback

Abre ao clicar no card **Cashback geral**.

Mostra:

- produto;
- quantidade;
- cashback;
- outros;
- total.

---

## 13. API

Endpoint:

```text
GET /api/painel
```

Sem cache:

```text
Cache-Control: no-store, max-age=0
```

Resposta principal:

- `atualizadoEm`
- `filtros`
- `registrosBrutos`
- `linhas`
- `totais`
- `diario`
- `unidades`
- `cashback`
- `cashbackDetalhes`
- `insights`

---

## 14. Deploy e versionamento

### 14.1 Fluxo de publicação

```text
código local
    |
git commit
    |
git push origin main
    |
Vercel deploy automático
    |
https://painel-fechamento-cis.vercel.app
```

### 14.2 Comandos principais

```bash
npm ci
npm run build
vercel --prod --yes
```

### 14.3 Renomeação do projeto

O projeto foi renomeado de:

```text
painel-performance
```

para:

```text
painel-fechamento-cis
```

O link público foi atualizado para:

```text
https://painel-fechamento-cis.vercel.app
```

---

## 15. Histórico de decisões

| Decisão | Motivo |
| --- | --- |
| Substituir Python por Next.js | Painel web, atualização imediata, sem dependência local |
| Consultar Salesforce direto | Eliminar Excel/pickle e base local |
| Manter planilha PITCH | Metas e audiências continuam sob controle do negócio |
| Usar Vercel | Deploy automático e HTTPS |
| API sem cache | Garantir dados atualizados ao abrir |
| Card de cashback geral | Mostrar relevância do cashback no faturamento |
| Ranking de produtos por cashback | Identificar onde o cashback é mais usado |
| Não alterar a regra de quantidade | Preservar a apuração oficial do painel |
| Documentar o projeto | Facilitar manutenção e onboarding |

---

## 16. Como rodar localmente

```bash
npm ci
# crie .env.local com:
# SF_LOGIN_URL
# SF_CLIENT_ID
# SF_CLIENT_SECRET
# GOOGLE_CREDENTIALS
npm run dev
```

Acesse:

```text
http://localhost:3000
```

Para validar a API:

```bash
curl "http://localhost:3000/api/painel"
```

---

## 17. Checklist de manutenção

Antes de publicar uma alteração:

- [ ] `npm run build` sem erros
- [ ] API `/api/painel` retornando dados
- [ ] regra de quantidade preservada
- [ ] audiência geral fixa correta
- [ ] cashback geral calculado corretamente
- [ ] ranking de cashback ordenado por valor
- [ ] `git push` concluído
- [ ] deploy no Vercel concluído
- [ ] link público acessível
