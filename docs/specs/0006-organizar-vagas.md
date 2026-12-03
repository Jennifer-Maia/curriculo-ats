# Spec 0006 — Organizar as vagas

Status: proposta · Data: 2026-12-03 · Base: specs [0001](0001-mvp.md) e [0004](0004-kit-candidatura.md) (ticket 3)

## Problema

Todas as vagas ficam numa lista só, para sempre, inclusive as já enviadas e as que não servem.

## Solução

Início → **Minhas vagas** com abas. Cada vaga fica em uma só:

| Aba | Regra |
|---|---|
| Analisar | sem análise e sem decisão |
| Decidir | analisada, sem decisão |
| Para candidatar | candidatura com status `salva` |
| Candidatei | status `candidatei` ou posterior |
| Descartadas | status `desisti` |

- Na vaga: **"Quero me candidatar"** e **"Não dá match"**. Nas listas: **"Não dá match"**.
- Em Descartadas: **"Recuperar"** (vai para Para candidatar) e **"Excluir de vez"**, com confirmação.
- "Registrar candidatura" numa vaga salva atualiza a mesma linha, com data e versão do CV.
- A tela Candidaturas e as recentes mostram só o que foi enviado.

## Dados

Não muda o banco: usa os status que já existem. Excluir a vaga apaga junto a análise, os CVs
adaptados e a candidatura dela (regra que já existe no banco).

## Critérios de aceite

1. Cada vaga cai na aba certa (teste).
2. Descartar e recuperar movem a vaga de aba (teste).
3. Excluir só acontece depois de confirmar (teste).
4. Registrar uma vaga salva não cria candidatura repetida (teste).
