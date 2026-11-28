# Como trabalhamos (fluxo com IA)

Baseado nas skills do Matt Pocock (<https://github.com/mattpocock/skills>, MIT).

Instalar no Claude Code (uma vez):

```bash
claude plugin install mattpocock-skills@claude-plugins-official
```

## Fluxo de uma funcionalidade

1. **Grilling** — a IA me entrevista até a ideia ficar clara (`grill-with-docs`).
2. **Spec** — vira um documento em `docs/specs/NNNN-nome.md`.
3. **Tickets** — a spec vira issues no GitHub (pedaços pequenos).
4. **Implementar com TDD** — teste primeiro, depois código (`tdd`, `implement`).
5. **Code review** — antes de juntar na `main` (`code-review`).
6. **Decisões importantes** viram um ADR curto em `docs/decisoes/NNNN-titulo.md`.

## Regras para o CLAUDE.md não crescer

- O `CLAUDE.md` só tem: o que é o projeto, comandos, regras que valem sempre e **links** para docs.
- Detalhe mora em `docs/`. A IA lê sob demanda, só quando precisa (economiza tokens).
- Ao final de uma tarefa: se algo novo vale **sempre**, vira 1 linha no `CLAUDE.md`; senão, vai para `docs/`.
- Revisar o `CLAUDE.md` a cada marco; meta: **menos de 60 linhas**.
