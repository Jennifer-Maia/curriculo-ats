# Spec 0003 — Vaga pelo link (LinkedIn)

Status: proposta · Data: 2026-12-01
Base: [spec 0001](0001-mvp.md) ("raspagem de link" estava fora do MVP), teste real no celular.

## Problema

No celular, copiar a descrição da vaga no LinkedIn é difícil. O "Compartilhar" do Android só manda
o link, e o app pede para colar o texto. No PC isso funciona, mas no celular trava o uso.

## Solução em duas etapas

**Etapa A (esta spec):** o app busca a descrição pelo link.
**Etapa B (depois, spec própria):** se a busca falhar, o app lê **prints** da vaga (Gemini lê a imagem).

## Fluxo (etapa A)

1. Chega só o link (compartilhado do LinkedIn ou colado no campo "Link da vaga").
2. O app chama a função `buscar-vaga` (Supabase Edge Function), mostra "Buscando a vaga pelo link…"
   e, se der certo, preenche o "Texto da vaga" e já faz o "Ler vaga" sozinho.
3. Se falhar, mostra o motivo e o caminho de hoje ("Abrir a vaga" e colar). Nada é salvo sem conferir.
4. Também há um botão **"Buscar pelo link"** para quando o link é colado à mão.

## Como a função busca

- Só aceita links do LinkedIn (`linkedin.com` e o encurtador `lnkd.in`). Qualquer outro site recebe
  "por enquanto só LinkedIn". Isso evita que a função vire um "abridor de qualquer endereço".
- Tira o **número da vaga** do link (`/jobs/view/123`, `/jobs/view/cargo-na-empresa-123`,
  `?currentJobId=123`). Link `lnkd.in` é seguido até o endereço final.
- Baixa a **página pública da vaga** (a mesma que aparece sem login) e tira cargo, empresa e
  descrição: primeiro dos dados estruturados da página (JSON-LD `JobPosting`) e, se não houver, do
  bloco da descrição. A descrição vira texto puro (listas viram "- item").
- Precisa de login no app (igual à função `ia`). **Não usa IA** e não conta no limite diário.

## Riscos

- O LinkedIn pode mudar a página ou bloquear acessos automáticos. Nesse caso a função responde erro
  claro e o app volta ao caminho de colar (e, na etapa B, ao print).
- Os termos de uso do LinkedIn não permitem acesso automatizado. O uso é pessoal, uma vaga por
  vez, só quando a própria pessoa compartilha o link.

## Fora desta spec

Ler prints (etapa B), outros sites (Gupy, Indeed…), buscar várias vagas de uma vez.

## Critérios de aceite

1. Os formatos de link acima dão o número certo da vaga; link de outro site é recusado (teste).
2. Da página da vaga saem cargo, empresa e descrição em texto puro (teste com página de exemplo).
3. No celular: compartilhar uma vaga do LinkedIn abre a Nova vaga já com os dados lidos.
4. Se a busca falhar, a tela explica e mantém o caminho de colar o texto.
