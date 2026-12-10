# Spec 0011 — Baixar o CV base em PDF

Status: feita · Data: 2026-12-10

## Problema

Só dava para baixar PDF do CV **adaptado** para uma vaga (tela Adaptar). O CV base, que é o currículo
"corrido" e serve para mandar a qualquer lugar, não tinha como sair do app.

## Solução

Botão **"Baixar PDF"** em Meu CV base, ao lado de "Salvar CV base" e "Reimportar".

- Usa o mesmo modelo clássico (simples, lido bem por ATS) e o mesmo gerador do CV adaptado
  (`baixarPdfCv`).
- Sai o CV **como está na tela**, inclusive edições ainda não salvas.
- Nome do arquivo: `CV - <nome>.pdf`.
- Gerado no aparelho, sem IA e sem enviar nada.

## Critérios de aceite

1. "Baixar PDF" gera o arquivo com o CV da tela e o nome `CV - <nome>.pdf` (teste).
2. Se a geração falhar, aparece "Não deu para gerar o PDF" (teste).
