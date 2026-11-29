# Estudo das referências (2026-11-28)

Só **ideias e fluxo**. Nada de código, texto ou visual copiado (licença PolyForm Noncommercial / JobStep).

## ATS Resume Optimizer (rodando em `localhost:8080`)

Como foi feito: análise do JavaScript servido pelo app (rotas e chamadas `/api/v1/...`). A análise automática
da REA bateu no limite de memória com o bundle (~740 KB minificado); o resto foi busca direta no arquivo.

### Telas (rotas)

| Grupo | Telas |
|---|---|
| Currículos | `/resumes`, `/resumes/new`, `/resumes/:id/edit`, `/upload` |
| Vagas | `/jobs`, `/jobs/new`, `/jobs/:id/edit`, `/jobs/:id/summary`, `/jobs/:id/preview`, `/jobs/:id/assistant`, `/jobs/:id/cost`, `/jobs/:id/process` |
| Análise | `/analyses/:id`, `/analyses/:id/rewrite` |
| Processos seletivos | `/processes/:id`, `/calendar` |
| Extras | `/linkedin`, `/chat`, `/notes`, `/preferences`, `/prompts`, `/settings` |

### Ideias que valem para nós

1. **Duas notas separadas**: "Nota ATS" (CV × vaga) e "Aderência" (vaga × minhas preferências: modelo de
   trabalho, salário, local). Vaga sem dados suficientes → "Sem nota" em vez de inventar número.
2. **Reescrita em etapas visíveis**: lendo → reescrevendo → **conferindo que nada foi inventado** →
   segunda passada só se algo faltou → nova nota → exportar. A checagem anti-invenção é uma etapa própria.
3. **Achados com severidade**: cada problema tem severidade, dimensão, sugestão e o **trecho exato** do CV
   (posição início/fim no texto) para destacar.
4. **Versões do CV**: cada vaga gera uma versão; exporta PDF e DOCX; modelos "Clássico" e outro.
5. **Palavras-chave da vaga** como tela própria (`/analyses/:id/keywords`).
6. Extras fora do nosso MVP: perguntas de entrevista, carta de apresentação, custo por vaga, agenda/Google
   Calendar, análise do LinkedIn, chat.

## JobStep (capturas em `jobstep/`)

Estudado pelas capturas e, depois, com a REA: ver [estudo REA do JobStep](estudo-rea-jobstep-2026-11-28.md)
(mapa da API, nota, sugestões, funil e paywall).

1. **Chat que propõe mudanças por item** ("Atualizar item da seção Experiência") com **Editar / Aceitar**.
2. Cada mudança aceita mostra o **ganho de nota** ("Pontuação do currículo +2") e a nota fica sempre visível no topo.
3. A IA **explica a escolha** ("deixei as 3 conquistas mais fortes, todas com número") e oferece trocar.
4. Prévia do CV ao lado, paginada.
5. Resumo de plano (nota de X para Y, vagas por semana, faixa salarial) — fora do MVP.
