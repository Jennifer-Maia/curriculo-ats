# Spec 0012 — Pedir ajuste e nível honesto

Status: feita · Data: 2026-12-10 · Base: specs [0002](0002-melhorar-cv-base.md) e
[0005](0005-confirmar-fatos.md)

## Problema

1. **Palavras fortes demais.** A IA às vezes escreve "especialista em AWS" quando a pessoa só tem
   conhecimentos. A checagem "nunca inventar" pega números e termos novos, mas não pega **nível**
   ("especialista", "avançado", "sólida experiência"), que é a forma mais comum de exagero.
2. **Sem jeito de dizer o que está ruim.** Quando um texto fica fora da realidade, a pessoa só pode
   aceitar, recusar ou editar sozinha. Muitas vezes não sabe o que pôr no lugar.
3. **Pouco espaço para explicar** na caixa "O que é verdade?": só uma linha curta por item.

## Solução

### 1. Nível honesto (duas camadas)

- **Prompt:** todas as ações que escrevem texto (`sugerir`, `melhorar-cv`, `reescrever-com-resposta`)
  ganham a regra: *palavras de nível ou intensidade só se o próprio CV usar essa palavra para aquele
  assunto*. Para o que a pessoa sabe pouco, usar "conhecimentos em" ou "noções de".
- **Checagem no app, sem IA:** a checagem "nunca inventar" passa a marcar **palavras de nível** que não
  estão no CV base (especialista, expert, sênior, avançado/a, domínio, profundo/a, sólido/a, vasto/a,
  amplo/a, referência, autoridade, master). A sugestão fica **bloqueada** como hoje ("não achei no seu
  CV base — especialista"), e a pessoa confirma ou pede para tirar.
  - Para palavra de nível, só **"É verdade"** libera a palavra. "Sei um pouco" faz a IA reescrever sem
    ela.

### 2. "Pedir ajuste" em cada sugestão

- Botão novo **"Pedir ajuste"** ao lado de Aceitar/Editar/Recusar, nas telas Adaptar e Melhorar CV.
- Abre um campo: *"O que ajustar? Ex.: 'não sou especialista, só tenho conhecimentos'"* (até 300
  caracteres) e o botão **"Refazer"**.
- A IA reescreve só aquele item seguindo o pedido. Usa a ação `reescrever-com-resposta`, sem ação nova.
  O texto novo passa pela checagem "nunca inventar" de novo: se o pedido trouxer fato novo (ex.: "reduzi
  30%"), a sugestão fica bloqueada até a pessoa confirmar.
- Uso opcional: o fluxo de hoje não muda para quem não precisa.

### 3. Mais espaço na caixa "O que é verdade?"

- Campo novo, no fim da caixa: **"Quer contar mais alguma coisa? (opcional)"**. O texto vai junto
  para a IA ao reescrever. O limite total da resposta (500 caracteres) continua.

## Fora desta spec

- Um campo único no fim da tela para comentar várias sugestões de uma vez. O pedido por bloco resolve o
  caso mais comum. Avaliar depois do uso real.

## Critérios de aceite

1. Texto sugerido com "especialista" que o CV base não tem fica bloqueado, citando "especialista"
   (teste). Com "especialista" já no CV base, passa (teste).
2. "Sei um pouco" para uma palavra de nível não libera a palavra (teste).
3. "Pedir ajuste" manda o pedido para a IA e troca o texto da sugestão. Um texto novo com fato novo fica
   bloqueado (teste).
4. O comentário geral da caixa "O que é verdade?" vai para a IA (teste).
5. Os prompts de `sugerir`, `melhorar-cv` e `reescrever-com-resposta` têm a regra de nível (teste).
