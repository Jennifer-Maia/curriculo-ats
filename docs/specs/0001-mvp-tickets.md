# Tickets do MVP (rascunho)

Base: [spec 0001](0001-mvp.md). Cada ticket é pequeno, testável e vira uma issue no GitHub.
"CA" = critério de aceite da spec que o ticket cumpre.

| # | Ticket | Depende de | CA |
|---|---|---|---|
| 1 | **Esqueleto**: Vite + React + TS, PWA instalável, testes (Vitest) e CI; deploy no Cloudflare Pages | — | — |
| 2 | **Checagem de build "sem chave"**: o build falha se achar padrão de chave de IA no bundle | 1 | 7 |
| 3 | **Supabase + login Google**: projeto, tela Entrar, sessão; tabelas da spec com RLS (migrations) | 1 | — |
| 4 | **Edge Function base**: interface `gerar(prompt, esquema)`, validação por esquema, só usuário logado, limite diário. Testes com provedor falso | 3 | — |
| 5 | **CV base (colar texto)**: `extrair-cv` → seções; tela Meu CV base para conferir/editar | 4 | — |
| 6 | **Importar PDF/DOCX**: extrair texto no navegador e seguir o fluxo do #5 | 5 | — |
| 7 | **Preferências**: tela + tabela (áreas-alvo, modelo, salário, local) | 3 | — |
| 8 | **Nova vaga (colar texto)**: `extrair-vaga`; dados extraídos editáveis | 4 | — |
| 9 | **Compartilhar do Android**: Web Share Target no manifest → abre Nova vaga preenchida; só link → pede o texto | 8 | 1 |
| 10 | **Nota ATS — regras**: módulo puro e determinístico, pesos num só lugar, decomposição | 5, 8 | 3 |
| 11 | **Nota ATS — IA + tela Vaga**: `avaliar`, nota final, achados por severidade, palavras-chave tem/falta | 10 | 3 |
| 12 | **Checagem "nunca inventar"**: módulo determinístico que bloqueia número/ferramenta/empresa/cargo/data fora do CV base | 5 | 2 |
| 13 | **Adaptar**: `sugerir` item a item com origem; Aceitar/Editar/Recusar; passa pela #12; prévia e nota atualizam | 11, 12 | 4 |
| 14 | **Exportar PDF clássico BR**: texto selecionável, estrutura inspirada no CV do JobStep (sem copiar visual) | 13 | 5 |
| 15 | **Candidaturas**: registrar em 1 toque (vaga + versão + data), lista filtrável, mudar status | 13 | 6 |
| 16 | **Início**: botão Nova vaga + candidaturas recentes com status e nota | 15 | — |

## Ordem sugerida

1 → 2 → 3 → 4 → 5 → 12 (núcleo de honestidade cedo) → 8 → 10 → 11 → 13 → 15 → 14 → 9 → 6 → 7 → 16.

Os módulos puros (#10 regras e #12 checagem) são os melhores para começar com TDD: não dependem de IA nem de rede.
