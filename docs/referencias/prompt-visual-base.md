# Prompt — visual base (estilo "fintech moderna", verde-limão)

Copie o bloco abaixo e cole no outro projeto.

```text
Aplique este sistema visual ao app. Use CSS puro com variáveis (custom properties) para
que trocar a paleta seja mudar só as variáveis do :root.

## Direção geral
Estilo de fintech moderna: limpo, com cantos bem arredondados, botões em pílula, cartões
levemente translúcidos com desfoque de fundo (vidro fosco) e uma única cor de destaque
verde-limão. Títulos grandes, pesados e com letras apertadas. Tema claro (creme) e escuro
(quase preto esverdeado), com um brilho suave da cor de destaque no fundo.

## Tipografia
- Fonte: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif.
- line-height 1.5; -webkit-font-smoothing: antialiased.
- H1: peso 800, letter-spacing -0.035em, line-height 1.05, tamanho clamp(1.9rem, 6vw, 2.75rem)
  (3rem no computador). H1 de destaque (boas-vindas): peso 850, -0.04em, até 4rem.
- H2: 1.15rem, peso 750, -0.02em. Rótulos pequenos: 0.75–0.85rem, MAIÚSCULAS,
  letter-spacing 0.08em, cor de texto suave.
- Números de destaque (ex.: nota): clamp(3rem, 12vw, 4.25rem), peso 850, -0.05em, line-height 1.

## Paleta — tema claro (padrão)
--fundo: #f5f6ef            (creme)
--fundo-brilho: rgb(190 242 100 / 35%)
--superficie: rgb(255 255 255 / 78%)   (cartões, translúcidos)
--superficie-forte: #ffffff            (campos, itens, diálogos)
--superficie-suave: rgb(15 23 18 / 4%)
--borda: rgb(15 23 18 / 10%)
--borda-forte: rgb(15 23 18 / 22%)
--texto: #0f1712
--texto-suave: #4f5b53
--destaque: #b4ec3c         (verde-limão: botão principal, seleção)
--destaque-forte: #9bd61f   (hover do destaque)
--destaque-texto: #0f1712   (texto em cima do destaque)
--destaque-tinta: #3f6212   (destaque usado como cor de texto/ícone/foco — contraste AA)
--sucesso: #15803d · --aviso: #b45309 · --erro: #b91c1c
--sombra: 0 1px 2px rgb(15 23 18 / 6%), 0 8px 24px rgb(15 23 18 / 6%)
--raio: 1.25rem · --raio-pequeno: 0.75rem

## Paleta — tema escuro
--fundo: #070b08
--fundo-brilho: rgb(163 230 53 / 16%)
--superficie: rgb(255 255 255 / 5%)
--superficie-forte: #111813
--superficie-suave: rgb(255 255 255 / 4%)
--borda: rgb(255 255 255 / 9%)
--borda-forte: rgb(255 255 255 / 20%)
--texto: #eef3ec
--texto-suave: #9aa79e
--destaque: #c6f432 · --destaque-forte: #d6ff4f · --destaque-texto: #0b1206
--destaque-tinta: #c6f432
--sucesso: #4ade80 · --aviso: #fbbf24 · --erro: #f87171
--sombra: 0 1px 2px rgb(0 0 0 / 40%), 0 12px 32px rgb(0 0 0 / 35%)

## Tema
- Três opções: Sistema → Claro → Escuro (botão redondo 2.75rem na barra do topo), salvo
  em localStorage e aplicado ao abrir.
- Implementação: :root = claro; :root[data-tema='escuro'] = escuro; e
  @media (prefers-color-scheme: dark) { :root:not([data-tema='claro']) { ...escuro } }.
- Ajustar color-scheme: light/dark em cada tema.

## Fundo
body com min-height 100dvh e dois brilhos radiais fixos da cor de destaque:
  radial-gradient(60rem 28rem at 85% -8rem, var(--fundo-brilho), transparent 70%),
  radial-gradient(40rem 22rem at -10% 10%, color-mix(in srgb, var(--fundo-brilho) 50%, transparent), transparent 70%),
  var(--fundo);
background-attachment: fixed.

## Superfícies (cartões)
- Fundo var(--superficie), borda 1px var(--borda), raio var(--raio), padding ~1.1rem,
  box-shadow var(--sombra), backdrop-filter: blur(10px).
- Cartão "herói" (boas-vindas, nota): fundo var(--superficie-forte) + radial-gradient
  da cor de destaque (22–40% de opacidade) saindo do canto superior direito.
- Estados (ok/atenção/erro) sempre como tinta suave com color-mix:
  fundo color-mix(in srgb, var(--cor) 10%, transparent) e borda 30–45% da mesma cor.
  Faixa lateral de 4px colorida para itens de lista com estado.

## Botões
- Todos em pílula (border-radius 999px), min-height 2.75rem (área de toque ≥ 44px).
- Principal: fundo --destaque, texto --destaque-texto, peso 700, padding 0.85rem 1.4rem,
  sombra colorida 0 6px 20px color-mix(in srgb, var(--destaque) 30%, transparent);
  hover → --destaque-forte; desabilitado opacity 0.5 sem sombra.
- Secundário: fundo --superficie, borda 1px --borda-forte, peso 600; hover escurece a borda.
- Invertido (destaque escuro): fundo --texto, texto --fundo.
- Link: cor --destaque-tinta, sublinhado com offset 3px.
- Filtros/abas: pílulas com borda; ativo = fundo --texto e texto --fundo.
- Selos (chips): 0.78rem, peso 700, pílula, padding 0.2rem 0.65rem, fundo com
  color-mix da cor do estado a ~14%.

## Formulários
- Campos: fundo --superficie-forte, borda 1px --borda-forte, raio --raio-pequeno,
  padding 0.75rem 0.9rem, min-height 2.75rem.
- Foco: borda --destaque-tinta + anel box-shadow 0 0 0 3px color-mix(destaque 30%).
- Rádio/checkbox como pílulas; marcada = borda --destaque-tinta e fundo
  color-mix(in srgb, var(--destaque) 18%, var(--superficie-forte)); accent-color --destaque-tinta.
- Label: peso 650, 0.9rem.

## Navegação
- Barra do topo sticky com vidro fosco (fundo color-mix(--fundo 72%) + blur(16px) saturate(1.4),
  aplicado num ::before para não quebrar elementos fixed), borda inferior --borda.
- Marca: texto peso 800 + um "ponto" circular de 0.85rem na cor de destaque com halo
  (box-shadow 0 0 0 4px destaque 25% e 0 0 18px destaque).
- Celular: barra inferior fixa flutuante (left/right 0.75rem, raio 1.5rem, vidro fosco,
  sombra), 5 itens com ícone + rótulo 0.7rem; o item central "+" é um círculo verde-limão
  com sombra colorida. Item atual: fundo --superficie-suave e ícone --destaque-tinta.
- Computador (≥ 900px): os mesmos itens viram pílulas dentro da barra do topo;
  item atual = fundo --texto, texto --fundo, ícone --destaque.
- Respeitar env(safe-area-inset-*).
- Barra de ações fixa no rodapé do conteúdo: pílula com vidro fosco, botão principal flex: 1.

## Layout responsivo
- Celular: coluna única, max-width 46rem, padding 1.5rem 1rem.
- ≥ 1100px: conteúdo até 78rem (84rem ≥ 1400px), em colunas — não a coluna do celular
  esticada. Telas de detalhe: grid lateral minmax(22rem, 27rem) + principal 1fr.
  Listas viram grade de cartões repeat(auto-fill, minmax(19rem, 1fr)).
  Formulários: coluna de até 56rem.
- Diálogo: largura min(34rem, 100vw - 1.5rem), raio --raio + 0.25rem,
  sombra 0 30px 80px rgb(0 0 0 / 45%), backdrop rgb(0 0 0 / 55%) com blur(4px).

## Transições e movimento
- Curtas e discretas: background/color/border-color/box-shadow em 0.15s;
  transform em 0.12s.
- Clique em botão: transform scale(0.98) no :active.
- Cartões clicáveis: hover translateY(-2px) + borda mais forte.
- Nada de animações longas ou chamativas.
- @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }

## Acessibilidade
- :focus-visible { outline: 2px solid var(--destaque-tinta); outline-offset: 2px; }
- ::selection com fundo --destaque e texto --destaque-texto.
- Contraste AA em todos os textos nos dois temas (por isso existe --destaque-tinta:
  o verde-limão puro não tem contraste como texto no tema claro).
- Área de toque ≥ 44px; -webkit-tap-highlight-color: transparent.
```
