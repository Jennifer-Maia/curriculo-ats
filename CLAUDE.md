# Currículo ATS

App pessoal (PWA para notebook e Android) que adapta o currículo a cada vaga para passar em ATS, dá nota e
registra candidaturas. Status: **MVP pronto** (2026-11-30), em teste de uso real (React + TS + Vite, PWA).

## Comandos
- `npm run dev` · `npm test` · `npm run lint` · `npm run typecheck` · `npm run build`
- CI (GitHub Actions) roda lint, tipos, testes e build em todo PR.

## Regras
- TDD: teste primeiro. Tickets = issues do GitHub (issue = ticket + 1).
- Responder em português do Brasil, simples e direto.
- **Nunca inventar** dados no CV: toda sugestão deriva do CV base.
- Dados pessoais (CVs) ficam em `privado/` (fora do git). Nunca commitar CV, chaves ou `.env`.
- Chave de IA nunca no código do navegador.
- Decisões grandes → ADR em `docs/decisoes/`. Funcionalidade nova → spec em `docs/specs/` antes de codar.

## Onde está cada coisa (ler só quando precisar)
- Visão, requisitos, perguntas em aberto e **próximos passos**: `docs/visao.md`
- Fluxo de trabalho e regra de tamanho deste arquivo: `docs/como-trabalhamos.md`
- Referências (JobStep, ATS Resume Optimizer): `docs/referencias/`
