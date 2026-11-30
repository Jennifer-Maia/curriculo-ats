# Tickets do MVP

Base: [spec 0001](0001-mvp.md). Cada ticket é pequeno, testável e vira uma issue no GitHub.
"CA" = critério de aceite da spec que o ticket cumpre. Issue no GitHub = número do ticket + 1.

| # | Ticket | Depende de | CA |
|---|---|---|---|
| 1 | **Esqueleto**: Vite + React + TS, PWA instalável, testes (Vitest) e CI; deploy no Cloudflare (Workers) | — | — |
| 2 | **Checagem de build "sem chave"**: o build falha se achar padrão de chave de IA no bundle | 1 | 7 |
| 3 | **Supabase + login Google**: projeto, tela Entrar, sessão; tabelas da spec com RLS (migrations) | 1 | — |
| 4 | **Edge Function base**: interface `gerar(prompt, esquema)`, validação por esquema, só usuário logado, limite diário. Testes com provedor falso | 3 | — |
| 5 | **CV base (colar texto)**: `extrair-cv` → seções; tela Meu CV base para conferir/editar | 4 | — |
| 6 | **Importar PDF/DOCX**: extrair texto no navegador e seguir o fluxo do #5 | 5 | — |
| 7 | **Preferências**: tela + tabela (áreas-alvo, modelo, salário, local) | 3 | — |
| 8 | **Nova vaga (colar texto)**: `extrair-vaga`; dados extraídos editáveis | 4 | — |
| 9 | **Compartilhar do Android**: Web Share Target no manifest → abre Nova vaga preenchida; só link → pede o texto | 8 | 1 |
| 10 | **Nota ATS — regras**: módulo puro e determinístico, pesos num só lugar, decomposição | 5, 8 | 3 |
| 11 | **Nota ATS — IA + tela Vaga**: `avaliar`, nota final com faixas, achados por severidade **agrupados por seção**, requisitos × experiência, palavras-chave tem/falta | 10, 17 | 3 |
| 12 | **Checagem "nunca inventar"**: módulo determinístico que bloqueia número/ferramenta/empresa/cargo/data fora do CV base | 5 | 2 |
| 13 | **Adaptar**: `sugerir` item a item com origem; **antes/depois** destacado; **progresso por seção**; Aceitar/Editar/Recusar; passa pela #12; prévia e nota atualizam | 11, 12, 17 | 4 |
| 14 | **Exportar PDF clássico BR**: texto selecionável, estrutura inspirada no CV do JobStep (sem copiar visual) | 13 | 5 |
| 15 | **Candidaturas**: registrar em 1 toque (vaga + versão + data), lista filtrável, mudar status | 13 | 6 |
| 16 | **Início**: botão Nova vaga + candidaturas recentes com status e nota | 15 | — |
| 17 | **Requisitos × experiência**: `ligar-requisitos` liga cada requisito a trechos do CV base; código confere que o trecho existe (senão descarta); status comprovado/parcial/falta | 5, 8 | 8 |

## Situação (2026-11-30)

Todos os 17 tickets estão na `main` (último: PR #41). Depois do MVP veio a spec
[0002 — Melhorar CV base](0002-melhorar-cv-base.md) (issue #31, PR #42).

## Ordem sugerida

1 → 2 → 3 → 4 → 5 → 12 (núcleo de honestidade cedo) → 8 → 17 → 10 → 11 → 13 → 15 → 14 → 9 → 6 → 7 → 16.

Os módulos puros (#10 regras, #12 checagem e a conferência de trechos do #17) são os melhores para começar com TDD: não dependem de IA nem de rede.
