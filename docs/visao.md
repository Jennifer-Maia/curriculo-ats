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

- Hospedagem do front: Vercel ou Cloudflare Pages?
