# 0001 — Arquitetura inicial

Data: 2026-11-28 · Status: aceita (stack do front pode ser revista)

## Decisões

| Tema | Decisão | Por quê |
|---|---|---|
| Dados | **Nuvem com sincronização** (Supabase: Postgres + login) | Usar no celular e no notebook com os mesmos dados |
| Login | **Sim**, Supabase Auth com **Google**; só a minha conta acessa (RLS) | Necessário para sincronizar; dados pessoais |
| IA | **Função no servidor** (Supabase Edge Function) guarda a chave | Chave nunca vai para o navegador |
| Provedor de IA | **Trocável**: uma interface única; começa com Claude | Poder trocar por custo/qualidade sem reescrever |
| Front | React + TypeScript + Vite, PWA (sugestão do Claude) | Instalável pelo Chrome no Android; ecossistema grande |
| Hospedagem do front | **Cloudflare Workers** (site estático; era Pages, ver nota abaixo) | Grátis e sem limite de banda |

## "REA" no pedido original

"REA" **não** é a stack: é a ferramenta **REA (Reverse Engineer Anything)**, usada para estudar como o
JobStep e o ATS Resume Optimizer funcionam. Uso só para entender ideias e fluxos — **não copiamos código,
textos nem visual** (licença PolyForm Noncommercial / direitos do JobStep).

## Consequências

- Precisa de projeto Supabase (grátis) e chave de IA guardada como segredo da função.
- Toda chamada de IA passa pela função, que também valida a regra "nunca inventar".

## Nota de 2026-11-30 — Workers em vez de Pages

O Cloudflare hoje cria projetos novos como **Workers com arquivos estáticos**; não há conversão para Pages.
Para nós dá no mesmo (grátis, sem limite, deploy a cada push na `main`, prévia por PR). Única diferença:
quando houver telas com endereço próprio (ex.: `/vaga/123`), o Worker precisa de `wrangler.jsonc` com
`not_found_handling: "single-page-application"`. As variáveis `VITE_*` ficam em Settings → **Build**.
