# Currículo ATS

Ferramenta pessoal para adaptar o currículo a cada vaga — **sem mentir** — e passar pelos filtros de ATS.
Gratuita, sem pegadinha de pagamento no final.

- Nota ATS do currículo para a vaga (0–100), com o que falta
- Adaptação do CV usando as palavras-chave da vaga, com aprovação item a item
- Exporta no modelo simples/clássico brasileiro
- Registro simples de onde me candidatei
- Funciona no notebook e no celular Android (PWA)

**Status:** planejamento. Próximo passo: grilling → primeira spec.

## Estrutura

```
.
├── CLAUDE.md                  # instruções curtas para a IA
├── docs/
│   ├── visao.md               # o que o app faz, prioridades, perguntas em aberto
│   ├── como-trabalhamos.md    # fluxo grilling → spec → tickets → TDD → review
│   ├── contexto-inicial.md    # a ideia original, como foi escrita
│   ├── specs/                 # uma spec por funcionalidade
│   ├── decisoes/              # ADRs (decisões de arquitetura)
│   └── referencias/           # JobStep, ATS Resume Optimizer
└── privado/                   # CVs e dados pessoais — NÃO vai para o git
```
