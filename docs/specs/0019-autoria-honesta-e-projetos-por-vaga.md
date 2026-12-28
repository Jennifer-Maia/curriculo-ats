# Spec 0019 — Autoria honesta e projetos por vaga

Status: implementada · Data: 2026-12-28

## Problema

- A adaptação trocou "Ajudei a estruturar a área" por "estruturei a área". Soa forte, mas é mentira.
- Para tirar um projeto de uma vaga era preciso apagá-lo do CV base.
- PDF importado deixava espaço antes da pontuação ("30 minutos ; os").

## Solução

- **Autoria** (`src/dominio/autoria.ts`, sem IA): se o CV base conta algo como trabalho em equipe ("ajudei",
  "participei", "com BI e Engenharia") e o texto novo assume sozinho, a sugestão fica bloqueada, inclusive no resumo.
  A pessoa responde "Fiz sozinha" ou "Foi em equipe". A mesma regra vai nas instruções da IA.
- **Projetos neste currículo**: caixas para marcar em cada vaga, com as tecnologias que combinam. A escolha fica no
  JSON da versão (`projetosOcultos`), sem migração.
- Pontuação colada na importação e no PDF.

## Limite

A checagem compara com o que está no CV base. Se lá já estiver "Estruturei", o app não tem como saber que foi em equipe.
