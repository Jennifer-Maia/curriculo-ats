# Spec 0005 — Confirmar fatos que não estão no CV base

Status: proposta · Data: 2026-12-03 · Base: [spec 0001](0001-mvp.md), ticket 12 (nunca inventar)

## Problema

Quando a sugestão cita algo fora do CV base (ex.: GitHub, DataViz), o app só avisa. A pessoa tem que
editar na mão, e o texto nem sempre fica bom.

## Solução

Sugestão bloqueada ganha o botão **"Responder e reescrever"**, que abre uma caixa de diálogo. Para
cada item que faltou:

- **É verdade** · **Sei um pouco** · **Não tenho**, e um campo opcional "Quer explicar?".

A IA reescreve o texto com as respostas. "Sei um pouco" não pode virar domínio. "Não tenho" sai do texto.
Em **Habilidades** não usa IA: mantém, marca "(básico)" ou tira a linha.

## Regras

- O texto novo passa de novo pela checagem. Só "é verdade" e "sei um pouco" contam como fato.
  Se sobrar algo sem confirmação, continua bloqueado.
- A pessoa ainda precisa tocar em **Aceitar**.
- As respostas valem para as outras sugestões enquanto a tela está aberta (já vêm preenchidas).
- O CV base não muda.

## Técnica

Usa a ação de IA que já existe (`reescrever-com-resposta`). Não precisa mexer no banco nem no servidor.

## Critérios de aceite

1. Só reescreve depois de responder todos os itens (teste).
2. Item "não tenho" que a IA deixar no texto mantém o bloqueio (teste).
3. O texto novo e o que faltou são salvos (teste).
