# Spec 0010 — Vagas sugeridas da Joonow

Status: proposta · Data: 2026-12-09 · Base: specs [0008](0008-vagas-sugeridas-solides.md) (Sólides) e
[0009](0009-vagas-sugeridas-gupy.md) (Gupy)

## Problema

Sólides e Gupy cobrem só as vagas das próprias plataformas. Muitas empresas publicam vagas em outros
sistemas (sites de carreira próprios e outras plataformas de recrutamento), e essas vagas não chegam
ao app.

A **Joonow** é um buscador brasileiro que reúne vagas de sites de carreira e de plataformas de
recrutamento. Ela tem um servidor MCP público (`https://www.joonow.com/mcp`). Testamos em 2026-12-09:
responde **sem login e sem chave** e tem 6 ferramentas (`search_jobs`, `get_job`, `get_company`,
`market_index`, `market_insights`, `latest_stories`).

## Solução

A busca das 8h e o botão **"Buscar agora"** passam a consultar também a Joonow, ao mesmo tempo que
Sólides e Gupy (`buscarEmTodas`). As vagas aparecem na mesma tela, com o selo **Joonow** e o botão
**"Abrir na Joonow"**.

| Regra | Valor (igual a 0008/0009) |
|---|---|
| Termos | engenheiro de dados, analytics engineer, data engineer, databricks, pyspark |
| Modalidade | só **remoto** no Brasil (`workModel: ["Remote"]`, `country: "BR"`) |
| Idade da vaga | últimos 30 dias (`postedWithinDays: 30`, `sort: "date"`) |
| Senioridade | o mesmo filtro pelo título da Gupy (ver abaixo) |
| O que entra | só vaga nova, que não está no app e **não é repetida de outra fonte** |

## O que vimos no teste real (2026-12-09)

| Ponto | Joonow | Consequência |
|---|---|---|
| Por chamada | no máximo 20 vagas | uma chamada por termo, `limit: 20`, sem paginar |
| Descrição | **não vem na busca** | `get_job` para cada vaga nova, como no `detalhar_vaga` da Sólides (no máximo 30 por execução) |
| Senioridade | o campo existe, mas quase sempre vem `Unknown` | **não usar o filtro da Joonow**: aplicar o mesmo filtro pelo título da Gupy |
| Contrato | `FullTime`, `Contractor` etc., muitas vezes `Unknown` | mostrar só quando conhecido (`Contractor` → PJ; `FullTime` → Tempo integral) |
| Termos amplos | "databricks" traz cientista de dados, DBA e arquiteto | aceitável: a nota rápida ordena, e existe o "Não dá match" |
| Repetidas | **muitas vagas são as mesmas da Gupy** (Mycon, BIP, Spread, Hitss…) | regra de repetidas, abaixo |
| Link | `url` (página da vaga na Joonow) e `applyUrl` (`/go/<id>`, redireciona para o site original) | guardar a `url` da Joonow como link |
| Atribuição | a ferramenta pede para mostrar o link da vaga e o crédito "Vagas via Joonow" | selo Joonow + botão "Abrir na Joonow" (link da própria vaga na Joonow) |

## Vagas repetidas entre fontes

A Joonow não diz de qual plataforma a vaga veio, e o nome da empresa muda entre fontes ("Stefanini" e
"Stefanini Group", "Mycon" e "Consórcio Mycon"). Por isso, a Joonow é a **última fonte**: uma vaga
dela **não entra** quando já existe no catálogo, nos últimos 60 dias, uma vaga de outra fonte com:

- o **mesmo título**, comparado sem acento, sem maiúsculas e sem sinais; **e**
- empresas com pelo menos **uma palavra significativa em comum**, ignorando palavras genéricas
  (grupo, consorcio, brasil, sa, ltda, tecnologia, consultoria…).

Se a dúvida ficar, a vaga entra. Melhor uma repetida que uma vaga perdida.

## Como funciona por dentro

- Nova coluna de fonte: `fonte` passa a aceitar `'joonow'` (migração ajusta o `check`). A chave fica
  `joonow:<id>`.
- O filtro de senioridade pelo título sai de `sugestoes-gupy.ts` e vai para um lugar comum, usado por
  Gupy e Joonow.
- Novo `supabase/functions/_shared/sugestoes-joonow.ts`: `search_jobs` por termo → filtro → tira as
  conhecidas e as repetidas → `get_job` das novas → grava.
- Repetidas: a função lê do catálogo `cargo` e `empresa` das vagas das outras fontes encontradas nos
  últimos 60 dias (uma consulta só) e compara em memória.
- A Joonow roda **depois** de Sólides e Gupy dentro de `buscarEmTodas`, para comparar com as vagas
  gravadas no mesmo dia. Uma falha dela não afeta as outras.
- No app: `Fonte` ganha `'joonow'`, e `NOME_FONTE` ganha "Joonow".
- Nenhum dado pessoal sai do app: para a Joonow vão só os termos e os filtros.

## Pergunta em aberto (resolver antes de implementar)

- **Termos de uso da Joonow:** a página de desenvolvedores (`joonow.com/pt-br/desenvolvedores`) e os
  termos recusam leitura automática (403). Antes de codar, **abrir no navegador** e conferir: se o uso
  pessoal com uma busca por dia é permitido, se há limite de chamadas e se a atribuição pedida é só o
  crédito com link.

## Fora desta spec

- `market_index`, `market_insights` e `latest_stories` (dados do mercado de trabalho). Podem virar uma
  tela de "como está o mercado de dados" no futuro.
- Filtro por salário mínimo (a Joonow tem, mas poucas vagas publicam salário).
- Vagas de fora do Brasil (`Anywhere`).

## Riscos

- Mais vagas repetidas do que a regra pega, ou uma vaga diferente com o mesmo título e empresa
  parecida sendo tirada. O "Não dá match" resolve o primeiro caso. O segundo é raro, porque compara
  título exato **e** empresa.
- Até 5 buscas + 30 detalhes por dia na Joonow. Se ela limitar o número de chamadas, reduzir os
  detalhes.

## Critérios de aceite

1. Com uma resposta simulada, a vaga da Joonow vira uma linha com `fonte = 'joonow'`, chave
   `joonow:<id>`, link da Joonow e a descrição do `get_job` (teste).
2. Vaga sênior/lead/especialista pelo título não entra; "Pl" e "Júnior" entram (teste, mesmo filtro
   da Gupy).
3. Vaga com o mesmo título e empresa parecida ("Mycon" e "Consórcio Mycon") de outra fonte não entra.
   Mesmo título com empresa diferente entra (teste).
4. Se o `get_job` falhar, a vaga é gravada sem descrição e não derruba as outras (teste).
5. Se a Joonow cair, Sólides e Gupy gravam normalmente e a tela avisa (teste).
6. A tela mostra o selo "Joonow" e "Abrir na Joonow" (teste).
