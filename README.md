# Painel Fechamento CIS — Febracis

Dashboard web de vendas do Fechamento CIS 253, com atualização imediata ao abrir.

**Link público:** https://painel-fechamento-cis.vercel.app  
**GitHub:** https://github.com/alinelucas-lab/painel-performance  
**Vercel:** `dados11/painel-fechamento-cis`

## O que mudou em relação ao painel Python

- não usa mais Python, Excel/pickle, Base Unificada local nem imagem no Drive;
- não espera 10 minutos: a API consulta o Salesforce a cada abertura/atualização;
- todos os filtros são editáveis na tela;
- metas e audiências continuam vindo da aba **PITCH** da planilha Google;
- inclui tabela por produto, rosca de meta, ranking volume × conversão, evolução diária, unidades e insights automáticos;
- usa a logo oficial em `public/logo.png` e a paleta do painel foi ajustada para acompanhar a identidade visual (azul-marinho e dourado);
- a seção **Análise das vendas** aparece no topo, logo abaixo do cabeçalho;
- inclui um card com o **total de cashback** usado no período, sem alterar a contagem de vendas;
- a **audiência geral** é fixa (11.389) e as audiências aplicadas por produto continuam vindo da planilha, sem somar as linhas.

## Filtros na tela

| Filtro | Finalidade |
| --- | --- |
| `dataInicio` / `dataFim` | período do `PedidoCispay__r.CreatedDate` (horário de Brasília) |
| `promocao` | `LIKE` no nome da promoção (padrão `%PITCH CIS 253%`) |
| `curso` | `LIKE` no nome do produto (padrão `%`) |
| `excecaoCurso` | exceção que entra independente da promoção (`%FAMÍLIA VIEIRA EM ALTO MAR%`) |
| `limiteDentro` | última data considerada “dentro do evento” |
| `inicioPos` / `fimPos` | intervalo considerado “pós evento” |

Use `%` como curinga do Salesforce. O botão **Restaurar padrão** volta aos valores originais do script.

## Arquitetura

- Next.js (App Router) + TypeScript + Recharts
- `app/api/painel/route.ts` → API em `/api/painel`, sem cache (`no-store`)
- `lib/salesforce.ts` → OAuth `client_credentials` com cache de token
- `lib/google.ts` → leitura da aba `PITCH` via service account
- `lib/painel.ts` → SOQL, conversão de moeda, agrupamento e cálculos
- deploy automático via GitHub → Vercel

## Regras replicadas do script original

- objeto: `ItemPedidoCispay__c`
- `Status__c NOT IN ('Cancelado','Pendente')`
- `NOT Produto__r.Name LIKE '%LIVRO%'`
- `ValorPago__c != 0` e `ValorPago__c != null`
- promoção informada, com `NOT LIKE '%UPGRADE%'`
- exceção: `FAMÍLIA VIEIRA EM ALTO MAR` entra até o fim do evento ou no pós-evento com a promoção informada
- conversão: `CRC 0,011`, `JPY 0,032`, `PYG 0,0009184`, `USD 5,66`, `AOA 0,004824561`, `EUR 6,15` e `BRL 1`
- produtos: `LIVRÃO`, `ME INTEGRAL`, `ME ENTRADA`, `CIS MENTORING`, `MÉTODO CIS GLOBAL`, `REVOLUTION`, `BB ENTRADA`, `BB INTEGRAL`, `NAVIO FAMILIA VIEIRA`

## Variáveis de ambiente

Configuradas como **Secrets** na Vercel (Production e Preview). Nunca commitar `.env.local`.

- `SF_LOGIN_URL`
- `SF_CLIENT_ID`
- `SF_CLIENT_SECRET`
- `GOOGLE_CREDENTIALS` (JSON da service account em uma linha)

## Desenvolvimento local

```bash
npm ci
# crie .env.local com as 4 variáveis acima
npm run dev
```

Acesse `http://localhost:3000`. Para validar somente a API:

```bash
curl "http://localhost:3000/api/painel"
```

Autor dos commits: `Aline Holanda Lucas <alinelucas-lab@users.noreply.github.com>`.

## Documentação completa

O mapeamento técnico e o histórico de decisões do projeto estão em:

**[docs/painel-fechamento-cis.md](docs/painel-fechamento-cis.md)**
