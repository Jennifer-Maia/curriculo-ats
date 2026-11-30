# Guia — Supabase + Google + Cloudflare (login)

Passo a passo para o login com Google funcionar no computador (localhost) e no site publicado.
Troque `SEU-SITE` pelo endereço que o Cloudflare deu (ex.: `curriculo-ats.SEU-USUARIO.workers.dev`).

> Valores que você vai anotar: **Callback URL** (Supabase), **Client ID** e **Client Secret** (Google),
> **Project URL** e **Publishable key** (Supabase). O Client Secret só vai no Supabase, nunca no código.

## 1. Supabase — copiar o endereço de retorno

1. <https://supabase.com/dashboard> → abra o projeto.
2. **Authentication → Sign In / Providers → Google**.
3. Copie o **Callback URL (for OAuth)**: `https://XXXX.supabase.co/auth/v1/callback`.
4. Deixe a aba aberta.

## 2. Google Cloud — tela de consentimento

Em <https://console.cloud.google.com>, confira no topo se o projeto certo está selecionado.
Menu → **Google Auth Platform** (ou "APIs e serviços → Tela de consentimento OAuth").

1. **Branding (Identidade visual)**
   - Nome do app: `Currículo ATS`
   - E-mail de suporte: o seu
   - **Domínios autorizados**: o endereço **completo** do projeto Supabase (`XXXX.supabase.co`, o mesmo
     do Callback URL) e o seu subdomínio do Cloudflare (`SEU-USUARIO.workers.dev`). Só `supabase.co` ou
     `workers.dev` dá "Domínio inválido", porque são domínios compartilhados entre muitos clientes.
   - Contato do desenvolvedor: o seu e-mail → Salvar
2. **Audience (Público-alvo)**
   - Tipo: **Externo**, status **Em teste** (não precisa publicar)
   - **Usuários de teste → Adicionar**: o seu Gmail que vai usar para entrar
3. **Data Access (Acesso a dados) → Adicionar escopos**: marque `openid`,
   `.../auth/userinfo.email` e `.../auth/userinfo.profile` → Atualizar → Salvar

## 3. Google Cloud — criar o cliente OAuth

**Google Auth Platform → Clients (Clientes) → Create client**

| Campo | Valor |
|---|---|
| Tipo de aplicativo | **Aplicativo da Web** |
| Nome | `Currículo ATS web` |
| Origens JavaScript autorizadas | `http://localhost:5173` e `https://SEU-SITE` |
| URIs de redirecionamento autorizados | **só** o Callback URL do passo 1 |

Criar → copie o **Client ID** e o **Client Secret** (baixe o JSON: o secret pode não aparecer de novo).

Cuidados: sem barra no final das origens; o redirecionamento é o do **Supabase**, não o do seu site.
Mudanças no Google podem levar alguns minutos para valer.

## 4. Supabase — ligar o Google

1. Volte em **Authentication → Sign In / Providers → Google**.
2. Ative **Enable Sign in with Google**.
3. **Client IDs**: cole o Client ID. **Client Secret**: cole o secret.
4. Deixe "Skip nonce checks" desligado → **Save**.

## 5. Supabase — endereços permitidos

**Authentication → URL Configuration**

- **Site URL**: `https://SEU-SITE`
- **Redirect URLs → Add URL** (uma de cada vez):
  - `http://localhost:5173/**`
  - `https://SEU-SITE/**`
- Save.

## 6. Supabase — criar as tabelas

1. **SQL Editor → New query**.
2. Cole todo o conteúdo de `supabase/migrations/20261130000000_tabelas_iniciais.sql` → **Run**.
3. Deve aparecer "Success. No rows returned". Confira em **Table Editor**: 7 tabelas, todas sem o
   aviso vermelho "RLS disabled".
4. Rode só uma vez (rodar de novo dá erro "already exists" — não estraga nada).

## 7. Supabase — valores para o app

- **Project URL**: botão **Connect** no topo (ou Project Settings → Data API).
- **Publishable key** (`sb_publishable_...`): Project Settings → **API Keys**.
- Nunca use a **secret** / `service_role` no app.

No computador, eles ficam no `.env.local`:

```
VITE_SUPABASE_URL=https://XXXX.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

## 8. Cloudflare — variáveis de **build**

O Vite grava esses valores no app **na hora do build**. Por isso eles vão nas variáveis de build,
não nas de execução.

1. **Workers & Pages → curriculo-ats → Settings → Build**.
2. Em **Variables and secrets** (dentro de *Build*) → **Add**:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable key
   - `NODE_VERSION` = `24`
3. Gere o site de novo: **Deployments → último deploy → Retry build** (ou junte algo na `main`).

Se aparecer "Configuração do Supabase faltando", as variáveis não chegaram ao build (passo 8).

## 9. Testar

1. Local: `npm run dev` → <http://localhost:5173> → **Entrar com Google**.
2. Site: `https://SEU-SITE` → **Entrar com Google**.
3. Aviso "O Google não verificou este app" é normal em modo teste: **Continuar**.
4. Depois de entrar, aparece "Olá, seu nome" e o botão **Sair**.

## Erros comuns

| Mensagem | Causa | Como resolver |
|---|---|---|
| Configuração do Supabase faltando | Variáveis não estavam no build | Passo 8 e gerar de novo |
| `redirect_uri_mismatch` | URI de redirecionamento no Google diferente do Callback URL | Passo 3, copiar de novo do passo 1 |
| `Error 403: access_denied` | Seu Gmail não é usuário de teste | Passo 2, Audience |
| `Unsupported provider` / provider not enabled | Google desligado no Supabase | Passo 4 |
| Entra mas volta para o localhost (ou outro site) | Endereço não está nas Redirect URLs | Passo 5 |
