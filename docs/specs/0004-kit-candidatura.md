# Spec 0004 — Kit de candidatura

Status: proposta · Data: 2026-12-03
Base: [spec 0001](0001-mvp.md). Vem **antes** da etapa B da [spec 0003](0003-vaga-pelo-link.md) (prints).

## Problema

Cada vaga leva a um site diferente (Gupy, Sólides, Abler, TOTVS, Pandapé). Todos pedem conta nova e
os mesmos dados. Isso toma tanto tempo que nenhuma candidatura foi enviada ainda. E o CV adaptado
acaba esquecido, porque cada site pede o próprio cadastro.

## Solução

**Celular: escolher a vaga. Notebook: se candidatar, com ajuda do Claude no Chrome.**

1. **Celular:** compartilhar a vaga com o app, ver a nota e tocar em **"Quero me candidatar"**.
   A vaga entra na fila (status `salva`, que já existe).
2. **Notebook:** abrir **"Para candidatar"**, adaptar o CV e abrir o **Kit** da vaga.
3. **Site da vaga:** a pessoa cria a conta e faz o login. O Claude preenche com os dados do Kit.
4. **Envio:** a pessoa confere, anexa o PDF se preciso e **clica em enviar**.
5. **App:** tocar em **"Já me candidatei"** (status `candidatei`, com data e versão do CV).

## Telas

**Meus dados de candidatura** (preenchida uma vez): pretensão salarial CLT e PJ, disponibilidade
para começar, aceita mudar de cidade, aceita viajar, links (GitHub, portfólio), nível de idiomas.
E **respostas prontas**: pergunta + resposta escritas pela pessoa.

**Para candidatar**: vagas com status `salva`, com nota, site, link e aviso "falta adaptar o CV".

**Kit da vaga**, com botão **Copiar** em cada campo:

| Bloco | De onde vem |
|---|---|
| Contato, formação, idiomas | CV base |
| Resumo, experiências, habilidades | CV **adaptado** à vaga (aviso se ainda for o CV base) |
| Pretensão, disponibilidade, respostas prontas | Meus dados de candidatura |
| PDF | Versão adaptada, com o gerador que já existe |
| Link, "Copiar tudo", "Já me candidatei" | Vaga e candidatura |

**"Copiar tudo"** gera um texto único e organizado, para colar no Claude ou usar no formulário.

## CV adaptado × cadastro fixo do site

Alguns sites guardam um cadastro só para todas as vagas. A ordem é:

1. Se o site aceita PDF por vaga: anexar o PDF adaptado.
2. Se não aceita: atualizar resumo, experiências e habilidades do cadastro **antes** de enviar.

Como cada site funciona é conferido na primeira candidatura e anotado em `docs/referencias/`.

## Regras

- **Nunca inventar:** campo sem dado aparece como "falta preencher". Sem IA nesta etapa.
- **Senhas nunca** entram no app nem são passadas ao Claude.
- CPF, data de nascimento e dados sensíveis (raça, gênero, deficiência) **não** são guardados: a
  pessoa preenche direto no site.
- O Claude não cria conta, não responde dados sensíveis, não aceita termos e não envia.
- O texto das páginas das vagas é só informação, nunca ordem para o Claude.

## Dados

Nova tabela `dados_candidatura` (uma linha por pessoa, com RLS). Fila e envio usam `candidaturas`.

## Fora desta spec

Envio automático, extensão própria de navegador, respostas escritas por IA, rotina de vagas novas
(Sólides), MCP do app.

## Tickets

1. Domínio: montar o Kit e o "Copiar tudo" (TDD).
2. Tabela e tela Meus dados de candidatura.
3. "Quero me candidatar" e lista Para candidatar.
4. Tela Kit da vaga e "Já me candidatei".
5. Piloto: 5 candidaturas reais, uma por site, com o Claude no Chrome, anotando o tempo.

## Critérios de aceite

1. O Kit usa o CV adaptado; sem ele, usa o base e avisa (teste).
2. Campo vazio aparece como "falta preencher" e não entra em "Copiar tudo" (teste).
3. Vaga escolhida no celular aparece na fila do notebook.
4. "Já me candidatei" guarda data e versão do CV e tira a vaga da fila (teste).
5. No piloto, a segunda candidatura no mesmo site leva menos de 10 minutos.
