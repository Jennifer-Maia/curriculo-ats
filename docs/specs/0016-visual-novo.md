# Spec 0016 — Visual novo (claro e escuro, celular e computador)

Status: implementada · Data: 2026-12-15
Referência: vídeo em `src/referencia-visual/` (fora do git): estilo de fintech moderna.

## Direção

- **Escuro** quase preto esverdeado, com brilho suave da cor de destaque no topo; **claro** em tom creme.
- **Cor de destaque** verde-limão (botões principais, foco, nota). Trocar a paleta = mudar as variáveis
  no começo de `src/index.css`.
- Títulos grandes e fortes; botões em **pílula**; **cartões** arredondados com borda leve e um pouco de
  transparência.
- Cores de estado (ok / atenção / falta) com contraste nos dois temas.

## Navegação

- Barra no topo com a marca e o botão de **tema** (Sistema → Claro → Escuro, salvo no aparelho).
- **Celular:** barra fixa embaixo com Início, Sugeridas, Adicionar (+), Candidaturas e Meu CV.
- **Computador (≥ 900 px):** os mesmos atalhos ficam na barra do topo; conteúdo mais largo.
- O Início vira um painel: saudação, botão grande "Nova vaga" e cartões de atalho.

## Layout no computador (≥ 1100 px)

Não é a coluna do celular esticada: conteúdo até ~78 rem de largura e em colunas.

- **Início:** painel de boas-vindas + atalhos empilhados ao lado; embaixo, "Minhas vagas" em grade de
  cartões e "Candidaturas recentes" na coluna da direita.
- **Vaga e Adaptar:** duas colunas — à esquerda nota, veredito, decisão e perguntas; à direita os
  detalhes (palavras-chave, pontos de melhoria, requisitos) ou as sugestões.
- **Listas** (candidaturas, sugeridas, minhas vagas): grade de cartões.
- **Formulários** (Nova vaga, CV base, Preferências, Melhorar): coluna de até 56 rem.

## Regras

- Nenhuma mudança de fluxo ou de texto dos botões existentes (testes continuam valendo).
- Acessível: foco visível, contraste AA nos textos, área de toque ≥ 44 px, respeita "reduzir movimento".

## Critérios de aceite

1. O tema escolhido é salvo e aplicado ao abrir (teste). "Sistema" segue o aparelho.
2. A navegação marca a tela atual e leva às telas certas (teste).
