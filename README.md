# Currículo ATS

Ferramenta pessoal para adaptar o currículo a cada vaga — **sem mentir** — e passar pelos filtros de ATS.
Gratuita, sem pegadinha de pagamento no final.

- Nota ATS do currículo para a vaga (0–100), com o que falta
- Adaptação do CV usando as palavras-chave da vaga, com aprovação item a item
- Exporta no modelo simples/clássico brasileiro
- Registro simples de onde me candidatei
- Funciona no notebook e no celular Android (PWA)

**Status:** MVP em construção — ver [spec 0001](docs/specs/0001-mvp.md) e [tickets](docs/specs/0001-mvp-tickets.md).

## Rodar

Precisa de Node 24.

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes (Vitest)
npm run build      # gera dist/ (PWA instalável)
```

## IA (Edge Function `ia`)

Toda chamada de IA passa pela função `supabase/functions/ia` (a chave nunca vai para o navegador).
Lógica testável em `supabase/functions/_shared/`: login → ação → entrada válida → limite diário →
Claude → saída validada por esquema.

- Provedor trocável. Padrão: **Gemini** (plano grátis do Google AI Studio; nesse plano o Google pode usar o
  conteúdo enviado para melhorar os produtos dele). Para usar Claude: `IA_PROVEDOR=claude` + `ANTHROPIC_API_KEY`.
- Reserva grátis: **OpenRouter** (`OPENROUTER_API_KEY`), só modelos `:free` e sem dados pessoais (ADR 0003).
- Segredos no Supabase (Edge Functions → Secrets): `GEMINI_API_KEY`. Opcionais: `IA_MODELO`
  (padrão `gemini-3.8-flash`), `IA_LIMITE_DIARIO` (padrão 50/dia).
- Publicar: `npm run deploy:ia -- --project-ref <ref>` (precisa de `npx supabase login` uma vez).

## Supabase (login e dados)

1. Copie a URL e a chave **publishable** do projeto para `.env.local`:
   `VITE_SUPABASE_URL=...` e `VITE_SUPABASE_PUBLISHABLE_KEY=...` (nunca a secret/service_role).
2. Login Google: provedor ativado em Authentication → Sign In / Providers; em URL Configuration,
   `http://localhost:5173/**` e o endereço do site publicado nas Redirect URLs.
3. Tabelas: rode os arquivos de `supabase/migrations/` em ordem (SQL Editor do Supabase → colar → Run).
   O teste `scripts/rls.test.ts` garante que toda tabela tem dono (`user_id`) e RLS ligado.

## Publicar (Cloudflare Workers)

O site é um Worker com arquivos estáticos, ligado a este repositório: cada push na `main` publica sozinho.
Em Settings → **Build** → Variables and secrets: `NODE_VERSION=24`, `VITE_SUPABASE_URL` e
`VITE_SUPABASE_PUBLISHABLE_KEY` (mesmos valores do `.env.local`). Passo a passo completo do login:
[docs/guia-login-google.md](docs/guia-login-google.md).

## Estrutura

```
.
├── CLAUDE.md                  # instruções curtas para a IA
├── src/                       # app React (PWA)
├── supabase/migrations/       # tabelas e regras de acesso (RLS)
├── public/                    # ícones e arquivos estáticos
├── docs/
│   ├── visao.md               # o que o app faz, prioridades, perguntas em aberto
│   ├── como-trabalhamos.md    # fluxo grilling → spec → tickets → TDD → review
│   ├── contexto-inicial.md    # a ideia original, como foi escrita
│   ├── specs/                 # uma spec por funcionalidade
│   ├── decisoes/              # ADRs (decisões de arquitetura)
│   └── referencias/           # JobStep, ATS Resume Optimizer
└── privado/                   # CVs e dados pessoais — NÃO vai para o git
```
