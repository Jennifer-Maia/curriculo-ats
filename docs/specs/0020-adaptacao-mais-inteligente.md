# Spec 0020 — Adaptação mais inteligente

Status: implementada · Data: 2026-12-29

## Problema

Num CV adaptado de verdade apareceram cinco falhas:

1. Itens com marcador duplo no PDF ("• - Preparo aulas").
2. Resumo curto, genérico e que diminui a pessoa ("em transição para…"), sem nenhum resultado.
3. Ferramenta que a vaga pede e o CV comprova (usada numa experiência) ficou fora das competências.
4. Ferramenta de um emprego foi parar no texto de outro. A checagem só olhava se existia em algum lugar do CV.
5. O texto novo passou a explicar *como* algo foi feito ("através de…") sem isso estar no CV.

## Solução

- **Marcador**: `semMarcador` tira "-", "•" etc. do começo do item, no CV salvo, nas sugestões e no PDF.
- **Resumo**: instruções novas (quem é, resultado com número, o que mais atende à vaga; nunca diminuir). O código confere
  e, se ainda vier fraco, pede uma reescrita sozinho, uma vez. O que sobrar vira aviso no cartão.
- **Competências**: ferramenta citada pela vaga e presente nas experiências ou projetos entra na sugestão de
  habilidades, mesmo que a IA esqueça. O que a pessoa disse "não tenho" não entra.
- **Ferramenta no emprego errado**: bloqueia e pergunta "é verdade?", salvo se a pessoa já confirmou.
- **Explicação nova**: aviso no cartão com o trecho, para a pessoa conferir. Não bloqueia.

## Limite

As checagens reconhecem nomes próprios e expressões conhecidas; não entendem todo tipo de exagero. A pessoa ainda revisa.

## Publicar

Função `ia` (instruções novas) antes do site. Sem migração.
