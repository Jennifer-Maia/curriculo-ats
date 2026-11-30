# 0002 — PDF do CV gerado no navegador (jsPDF)

Data: 2026-11-30 · Status: aceita

## Decisão

O PDF "clássico BR" (ticket 14) é gerado **no próprio navegador** com a biblioteca **jsPDF**, fonte
padrão Helvetica, uma coluna, A4. A biblioteca só é baixada quando a pessoa toca em "Baixar PDF".

## Por quê

- **Texto de verdade** (selecionável): o ATS lê o conteúdo; nada de imagem nem tabela.
- **Grátis e sem servidor**: não gasta Edge Function nem cota; funciona no celular e no notebook.
- **Mesmo resultado em todo aparelho** (ao contrário de "Imprimir → Salvar como PDF", que muda por navegador).
- jsPDF é mantida (v4); a alternativa pdf-lib não recebe atualização desde 2022.

## Limites conhecidos

- A fonte padrão só escreve o alfabeto latino (acentos do português ok). Emoji e símbolos raros saem do
  PDF; "→" vira "->" (`paraWinAnsi` em `src/dominio/cv-classico.ts`).
- O pacote jsPDF pesa ~130 KB (gzip), num arquivo separado que só carrega ao exportar.
