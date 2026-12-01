# Visão do produto

> Texto original da ideia: [contexto-inicial.md](contexto-inicial.md).

## Problema

Robôs de ATS descartam currículos antes de um humano ver. Ferramentas como o JobStep ajudam, mas escondem o
preço até o fim do fluxo. Queremos uma ferramenta **própria, gratuita e honesta**.

## Para quem

Uso pessoal (Jennifer), procurando vagas de dados (engenharia **e** analytics) principalmente pelo celular.

## O que o app precisa fazer

| # | Capacidade | Prioridade |
|---|---|---|
| 1 | Guardar meu **currículo base** (importar PDF/DOCX ou colar texto) | MVP |
| 2 | Cadastrar uma **vaga** (colar texto/link) e extrair cargo, modelo (remoto/híbrido/presencial), requisitos, palavras-chave, valores da empresa | MVP |
| 3 | Dar uma **nota ATS** (0–100) do CV para a vaga, explicando o que falta | MVP |
| 4 | **Adaptar o CV à vaga sem mentir**: reordenar, enxugar bullets (máx. ~3 fortes por experiência, com número), usar as palavras-chave da vaga; mostrar o que mudou e por quê; eu aceito/edito cada sugestão | MVP |
| 5 | Exportar o CV no **modelo simples/clássico BR** (PDF; DOCX depois) | MVP |
| 6 | **Registro de candidaturas**: vaga, empresa, data, link, versão do CV usada, status | MVP |
| 7 | Funcionar no **notebook e no Android** (PWA instalável pelo Chrome) | MVP |
| 8 | Seleção múltipla de áreas/cargos-alvo (ex.: engenharia + analytics) | MVP |
| 9 | Preparação para entrevista, carta de apresentação | Depois |
| 10 | MCP próprio (ex.: Claude acessar minhas vagas/CVs) | Depois |

## Princípios

1. **Nunca inventar** experiência, número ou ferramenta. Toda sugestão tem que vir do CV base.
2. **Seguro**: CV e vagas são dados pessoais. Chave de IA nunca exposta no navegador. Repositório privado.
3. **Simples de usar no celular**: poucos toques entre "vi a vaga" e "CV adaptado + candidatura registrada".
4. **Sem pegadinha**: nada pago escondido.

## Decisões já tomadas

Ver [ADR 0001](decisoes/0001-arquitetura-inicial.md): dados na nuvem (Supabase) com login, IA via função no
servidor, provedor trocável (começa com Claude), front React + TS + Vite como PWA. "REA" = ferramenta de
engenharia reversa para estudar as referências, não a stack.

## Perguntas em aberto

- Nenhuma no momento (ver spec 0001).

## Situação e próximos passos (2026-11-30)

MVP completo na `main` (spec 0001) + [Melhorar CV base](specs/0002-melhorar-cv-base.md). Site publicado
sozinho pelo Cloudflare a cada merge na `main`.

**Agora: testar no uso real** (celular), principalmente:
- instalar no Android e compartilhar uma vaga do LinkedIn (critério de aceite 1 — só dá para testar no aparelho);
- importar o CV em PDF; registrar candidatura no celular e ver no notebook.

**Ideias para depois** (cada uma precisa de spec curta antes de codar; escolher pelo que fizer falta no uso):

| Ideia | Origem | Observação |
|---|---|---|
| Carta de apresentação para a vaga | item 9 | Sugestão para começar: reaproveita requisitos comprovados e "nunca inventar" |
| Preparação para entrevista (perguntas prováveis da vaga × meu CV) | item 9 | |
| Exportar em DOCX | item 5 | O PDF já existe (ADR 0002) |
| Checklist por vaga (CV adaptado, candidatura, entrevista) | estudo JobStep | |
| Nota geral do CV sem vaga, na tela Melhorar | spec 0002 (fora) | |
| MCP próprio (Claude acessar minhas vagas/CVs) | item 10 | |

**Pendências pequenas**
- O check "Workers Builds" do Cloudflare falha nas **prévias** dos PRs (o build da `main` passa e publica).
  Provável causa: variáveis `VITE_*` só configuradas para produção. Não bloqueia nada.
