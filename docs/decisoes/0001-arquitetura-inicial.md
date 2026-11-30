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
| Hospedagem do front | **Cloudflare Pages** | Grátis e sem limite de banda |

## "REA" no pedido original

"REA" **não** é a stack: é a ferramenta **REA (Reverse Engineer Anything)**, usada para estudar como o
JobStep e o ATS Resume Optimizer funcionam. Uso só para entender ideias e fluxos — **não copiamos código,
textos nem visual** (licença PolyForm Noncommercial / direitos do JobStep).

## Consequências

- Precisa de projeto Supabase (grátis) e chave de IA guardada como segredo da função.
- Toda chamada de IA passa pela função, que também valida a regra "nunca inventar".

## Nota de 2026-11-30 — IA começa no Gemini (grátis)

A assinatura do Claude não cobre a API (cobrança à parte). Por enquanto o provedor padrão é o **Gemini**
(plano grátis do Google AI Studio, modelo `gemini-3.8-flash`). Custo: no plano grátis o Google pode usar o
conteúdo enviado (CV e vagas) para melhorar os produtos dele. Claude continua implementado: basta
`IA_PROVEDOR=claude` + `ANTHROPIC_API_KEY`. A interface única de provedor não mudou.
