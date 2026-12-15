# Spec 0013 — Vaga pelo link de qualquer site

Status: implementada · Data: 2026-12-15
Base: [spec 0003](0003-vaga-pelo-link.md) (só LinkedIn).

## Problema

Colar o link de uma vaga só preenche nome e descrição sozinho quando o link é do LinkedIn. Links da
Sólides, Vagas.com, InfoJobs, Gupy, Greenhouse etc. obrigam a copiar e colar o texto.

## Solução

A função `buscar-vaga` passa a aceitar link de **qualquer site público** de vaga:

1. **LinkedIn** continua igual (spec 0003).
2. **Outros sites**: baixa a página e tenta, nesta ordem:
   - dados estruturados `JobPosting` (JSON-LD) — Sólides, Vagas.com, InfoJobs, Gupy e muitos ATS usam;
   - senão, o texto visível da página (parte `<main>`/`<article>`, sem menu, cabeçalho e rodapé), com o
     cargo tirado do `og:title`, do primeiro `<h1>` ou do `<title>`.
3. Se o texto for curto demais (site que só monta a página no navegador, ou pede login), responde
   erro claro e o app volta ao caminho de colar.

No app: o botão "Buscar pelo link" funciona com qualquer link `http(s)`, e o "Compartilhar" do
Android busca sozinho com qualquer link. O cargo que veio da página tem prioridade sobre o que a IA
leu (a não ser que eu tenha digitado o "Nome da vaga").

## Segurança (a função vira um "abridor de endereços")

- Só `http`/`https`, portas padrão, sem usuário/senha no link.
- Recusa `localhost`, nomes sem ponto, `.local`/`.internal`/`.localhost` e **qualquer IP escrito
  direto** no link (evita acessar a rede interna do servidor).
- Redirecionamentos são seguidos um a um (no máximo 5), checando cada endereço com as mesmas regras.
- Precisa de login, tempo máximo de 10 s e página de até 3 MB (igual hoje).

## Fora desta spec

Sites que bloqueiam acesso automático (ex.: Indeed) ou só funcionam com login continuam no caminho
de colar o texto (ou, no futuro, ler print — etapa B da spec 0003).

## Critérios de aceite

1. Página com JSON-LD `JobPosting` → cargo, empresa e descrição (teste).
2. Página sem JSON-LD → cargo do `og:title`/`h1` e descrição do texto principal, sem menu/rodapé (teste).
3. Links inseguros (IP, localhost, porta estranha, redirecionamento para IP) são recusados sem baixar (teste).
4. No app, link de qualquer site ativa "Buscar pelo link" e o Compartilhar busca sozinho (teste).
