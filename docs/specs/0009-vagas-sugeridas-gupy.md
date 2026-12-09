# Spec 0009 — Vagas sugeridas da Gupy

Status: feita · Data: 2026-12-09 · Base: spec [0008](0008-vagas-sugeridas-solides.md) (Vagas sugeridas da Sólides)

## Problema

A spec 0008 só busca na Sólides e diz que "não há MCP oficial da Gupy para candidatos". Isso mudou:
a Gupy lançou um servidor MCP público para candidatos (`https://candidates.mcp.api.gupy.io/mcp`).
Ele é gratuito, só faz busca e responde **sem login e sem chave**. Testamos em 2026-12-09: 4
ferramentas (`search_jobs`, `get_job_by_id`, `list_companies`, `get_company_by_id`). Boa parte das
vagas de dados do Brasil está na Gupy.

## Solução

A busca das 8h (e o botão **"Buscar agora"**) passa a buscar **também na Gupy**. As vagas entram na
mesma tela **Vagas sugeridas**, com a mesma nota rápida e os mesmos botões. Cada vaga mostra de onde
veio: um selo **Sólides** ou **Gupy**, e o botão vira **"Abrir na Gupy"** quando for o caso.

| Regra | Valor (igual à 0008, configurável depois) |
|---|---|
| Quando | junto com a Sólides: todo dia às 8h (Brasília) + "Buscar agora" |
| Termos | engenheiro de dados, analytics engineer, data engineer, databricks, pyspark |
| Modalidade | só **remoto** (`workplaceTypes: "remote"`) |
| Senioridade | júnior e pleno (ver "Diferenças da Gupy") |
| Idade da vaga | só vagas publicadas nos **últimos 30 dias** |
| O que entra | só vaga que ainda não está no app (nem sugerida, nem descartada) |

## Diferenças da Gupy (o que muda em relação à Sólides)

| Ponto | Sólides | Gupy |
|---|---|---|
| Busca | `buscar_vagas_por_perfil` (várias consultas numa chamada) | `search_jobs`: **uma chamada por termo**, `sortBy: publishedDate`, `limit: 30` |
| Descrição completa | precisa de `detalhar_vaga` | **já vem na busca**, sem chamada extra |
| Filtro de senioridade | existe | **não existe** → filtro pelo **título**: descarta vaga com sênior, sr, especialista, lead, líder, principal, staff, coordenador, gerente, estágio |
| Vagas antigas | não aparecem | aparecem (o teste trouxe vaga de 2022) → filtro de 30 dias pelo `publishedDate` |
| Banco de talentos, estágio, aprendiz | — | descartar (`type` talent_pool, internship ou apprentice, ou título com "banco de talentos") |
| Empresa | campo `empresa` | `careerPageName`. Em vaga confidencial (`isConfidentialCareerPage`), mostrar "Empresa confidencial" e **nunca** tentar descobrir qual é |
| Salário | não vem | vem `salary.label` (ex.: "Esta vaga não possui faixa salarial informada."). Mostrar só quando houver valor (status diferente de `not_disclosed`) |
| Link | `link_candidatura` | `jobUrl` |

Uma vaga com senioridade mista no título (ex.: "PL/SR") **entra**. Só sai quando o título indica
apenas um nível que não queremos.

## Nota rápida

A mesma da 0008, sem IA: das tecnologias de dados que a vaga cita, quantas aparecem no CV base. Só
serve para ordenar a lista, que mistura Sólides e Gupy.

## Como funciona por dentro

- **Catálogo comum para as duas fontes.** Na tabela `vagas_solides` entra uma coluna
  `fonte text not null default 'solides'` (`'solides'` ou `'gupy'`) e uma coluna opcional `salario`.
  A chave das vagas da Gupy recebe prefixo: `gupy:3682514`. Assim um ID numérico da Gupy nunca bate
  com um da Sólides, `vagas_solides_decisoes` continua funcionando sem mudança, e as vagas e decisões
  que já existem ficam como estão. (Renomear a tabela para `vagas_sugeridas` fica para quando entrar
  uma terceira fonte.)
- **Código:** novo `supabase/functions/_shared/sugestoes-gupy.ts`, com o mesmo formato do da Sólides
  (transformar a resposta em `LinhaVagaSolides` + filtros). O cliente MCP (`lerRespostaMcp`, sessão)
  passa para um arquivo comum e serve às duas fontes.
- **A Edge Function `buscar-sugestoes`** chama as duas fontes **em paralelo**. Se uma falhar, a outra
  grava normalmente, e a resposta diz qual falhou.
- **Limite por execução:** no máximo 5 chamadas à Gupy (uma por termo) e 30 vagas novas gravadas.
- **Nenhum dado pessoal sai do app:** para a Gupy vão só os termos e os filtros. O CV base não sai do
  app (a nota rápida é calculada no app, como hoje).
- O app (`src/dados/sugestoes.ts`) lê também `fonte` e `salario` para mostrar o selo, o salário e o
  texto do botão.

## Fora desta spec

- Ferramentas `list_companies` / `get_company_by_id` (dados da empresa). Podem entrar depois, junto
  com as dimensões do "radar de vagas" das skills da Gupy (remuneração, modalidade, benefícios,
  exigências, carreira, cultura).
- Glassdoor (só via terceiro pago, a HasData) e Indeed (o MCP só funciona dentro do Claude, com login
  na conta Indeed). Ficam de fora por ora.
- Candidatar pela Gupy: o MCP não oferece isso. O botão só abre a vaga no site.
- Editar termos e filtros pela tela.

## Riscos

- O MCP é novo e pode mudar ou sair do ar. Se a Gupy falhar, a Sólides segue funcionando, e a tela
  mostra "não consegui buscar na Gupy hoje".
- O filtro de senioridade pelo título vai errar às vezes (vaga sênior sem "sênior" no título). Para
  isso existe o "Não dá match".
- A busca por termo pode trazer a mesma vaga em mais de um termo. A função tira as repetidas pelo ID
  antes de gravar.

## Critérios de aceite

1. Com uma resposta simulada da Gupy, a vaga vira uma linha com `fonte = 'gupy'`, chave `gupy:<id>`,
   cargo, empresa, local, link e descrição completa (teste).
2. Vaga com mais de 30 dias, banco de talentos ou título só sênior/especialista/lead/estágio não
   entra. Vaga "PL/SR" entra (teste).
3. Vaga confidencial aparece como "Empresa confidencial" (teste).
4. A mesma vaga vinda de dois termos é gravada uma vez só, e vaga já sugerida, trazida ou descartada
   não volta (teste).
5. Se a Gupy der erro, as vagas da Sólides são gravadas mesmo assim e a resposta informa a falha
   (teste).
6. A tela mostra o selo da fonte, o salário (quando houver) e "Abrir na Gupy" (teste).
7. Rodando no Supabase, às 8h aparecem vagas novas da Gupy junto com as da Sólides (conferir no uso
   real).
