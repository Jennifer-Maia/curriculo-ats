# Spec 0015 — Perguntas da vaga (lapidar o CV com fatos meus)

Status: implementada · Data: 2026-12-15
Base: specs [0005](0005-confirmar-fatos.md) (confirmar fatos) e [0014](0014-nota-depois-e-vale-candidatar.md).

## Problema

As sugestões só reaproveitam o que já está no CV base. Muita coisa verdadeira não está escrita
(ferramentas que usei, resultados com número, tamanho do time) e, por isso, nunca entra no CV
adaptado. A nota não sobe, e o "nunca inventar" bloqueia o que eu teria para contar.

## Solução

Na tela **Adaptar**, antes de gerar sugestões, um bloco **"Perguntas desta vaga"**:

1. Botão **"Fazer perguntas sobre esta vaga"**. A IA lê a vaga, o CV e o que falta
   (requisitos em falta/parciais, conquistas sem número) e cria **até 8 perguntas curtas e específicas
   desta vaga**. Ex.: *"A vaga pede Airflow para orquestrar pipelines. Você já agendou ou orquestrou
   cargas com alguma ferramenta? Onde?"*, *"No projeto de painéis da Empresa X, quantas pessoas usavam
   e quanto tempo economizou?"*.
2. **Uma pergunta por vez** ("2 de 6"), com o requisito que ela atende, respostas rápidas
   (**Sim, já fiz · Um pouco / estudei · Não tenho**), um campo "Conte com suas palavras" com exemplo
   de formato, e **Pular**.
3. As respostas viram **fatos meus**, salvos na conta e **reaproveitados em todas as vagas** (a IA não
   repete pergunta já respondida). Dá para apagar um fato.
4. "Gerar sugestões" passa a usar os fatos: a IA pode usá-los no texto (o "pouco" vira "noções de"),
   e a checagem "nunca inventar" aceita o que está nas respostas. "Não tenho" continua proibido.

Depois: aceitar sugestões → **Calcular nota depois** (spec 0014) mostra quanto subiu.

## Regras

- A IA **não sugere respostas** e não cria fatos: só pergunta. O fato é o que eu escrevi.
- Pergunta sem exagero de nível; resposta "Um pouco" nunca vira "especialista" (regra de nível, spec 0012).
- O CV base não muda. Os fatos ficam numa tabela própria (`fatos`), só minha (RLS).
- Ação nova de IA `perguntar-vaga` (com dados do CV: não usa a IA reserva).

## Critérios de aceite

1. A ação `perguntar-vaga` recebe CV, vaga, lacunas e assuntos já respondidos; o prompt proíbe sugerir
   respostas (teste).
2. Perguntas sobre assunto já respondido não aparecem de novo (teste).
3. Responder salva o fato com a vaga; pular não salva; "Não tenho" salva como negado (teste).
4. "Gerar sugestões" manda os fatos para a IA e tira das faltas o requisito que eu confirmei (teste).
5. Sugestão que usa um fato confirmado não fica bloqueada; fato negado continua bloqueando (teste).
