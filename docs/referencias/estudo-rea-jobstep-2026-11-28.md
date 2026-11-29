# Estudo REA do JobStep (2026-11-28)

Só **ideias, fluxo e formato de dados**. Nada de código, texto ou visual copiado.
Os scripts baixados para análise ficaram fora do repositório e foram apagados depois.

## Como foi feito

- Chrome headless (sem interface) abrindo a página pública do verificador ATS
  (`jobstep.io/pt-br/lps/verificador-ats-de-curriculo`) → `analyze_web_bundle` da REA
  (92 scripts, evidência `ev_186873cd…`). A REA achou as rotas do app (Next.js + React), mas não os
  endereços da API, porque eles são montados na hora em que o site roda.
- Complemento: baixei os scripts públicos que a página carrega e li o **cliente de API gerado** (OpenAPI)
  que vem junto. Ele traz os **90 endereços** do servidor, com os parâmetros.
- Limite: nada depois do login foi executado. Isto é o que o código **declara**, não o que vimos rodar.
  Os textos traduzidos do painel não vêm nesses scripts.
- Obs. técnica: o Claude Code roda dentro do VS Code em **Flatpak**, então o Chrome não consegue usar o
  sandbox próprio. Rodei com `--no-sandbox`, ainda preso dentro do Flatpak, só para este site.

## Mapa do produto (pelos endereços da API)

| Área | Endereços principais | O que mostra |
|---|---|---|
| CV | `cv/create-from-upload`, `cv/{id}`, `cv/{id}/pdf`, `cv/templates`, `cv/{id}/style`, `cv/{id}/auto-layout` | Upload, editor, modelos, layout automático |
| **Nota do CV** | `cv/score/{cv_id}` → `overall_score` (0–1, exibido ×100) | Nota geral, sem vaga |
| **Chat de melhoria por área** | `cv/improve-chat/{cv_id}/{feedback_area}/start · turn · history`, `…/overview` | Um chat **por área do CV**, com progresso por área |
| **Adaptar à vaga** | `cv/tailor-resume/{job_id}/start`, `…/{cv_id}/score`, `…/experience-matches`, `…/suggestions`, `…/suggestions/{id}/accept · reject`, `…/chat/turn` | Nota CV×vaga, **ligação experiência↔requisito**, sugestões aceitar/recusar, chat |
| Revisão | `cv/{id}/review/diff`, `…/diff/suggestion/{id}` | Mostra o **antes/depois** (diff) |
| Vagas | `jobs/create-with-url`, `jobs/create-with-title`, `jobs/{id}/enrich`, `jobs/{id}/checklist`, `jobs/{id}/status`, `jobs/{id}/interview-dates` | Vaga por link ou título; IA "completa" a vaga; **checklist** por vaga; status; datas de entrevista |
| Outros | `cv/{id}/translate`, `cv/{id}/target-country`, `documents/reference-cover-letters`, `transcriptions` | Tradução, país-alvo, carta, áudio→texto |
| Cobrança | 20 endereços em `subscriptions/*` (checkout, pausa, **oferta de retenção**, cupom de "churn", oferta na saída do checkout) | Muita engenharia de retenção |

## Como a nota aparece

- Nota guardada de 0 a 1 e mostrada de 0 a 100.
- Faixas da compatibilidade com vaga: **≥ 85 "top"**, **70–84 "bom encaixe"**, **< 70 "ok"**
  (verde, amarelo, neutro). O detalhe mostra 3 fatores: **cargo, local, senioridade**.
- Na página pública, a nota do CV aparece com 3 dimensões: **Abrangência, Estrutura, Clareza**, e uma
  frase do tipo "entre os X% melhores".

## O funil (e onde está a "pegadinha" de que você reclamou)

1. **Onboarding longo de "posicionamento"**, 23 etapas, antes de entregar valor: país, cidade, área, cargo,
   nível, tipo de vaga, remoto, faixa salarial, meta de entrevistas por semana, obstáculos, prova social,
   "plano pessoal"...
2. **Fluxo do primeiro download** (`/dashboard/first-download`), com 18 etapas: avaliação no Trustpilot,
   link da vaga, sugestões de adaptação, carta, enviar candidatura.
3. **Paywall escondido no meio do trabalho**:
   - o chat de melhoria pergunta ao servidor `will-paywall` **antes de cada mensagem**, ou seja, a
     cobrança pode aparecer no meio da conversa;
   - o download do PDF é controlado no servidor (`x-was-first-download`); depois do primeiro download,
     quem não é Premium é mandado para `/paywall`.
   - Isso confirma a sua experiência: o app deixa você investir tempo e cobra perto do fim.

## O que levar para o nosso app

| Ideia do JobStep | Como fica no nosso | Status |
|---|---|---|
| Sugestão como **objeto com aceitar/recusar** no servidor | Já está na spec (`sugestoes.estado`) | ✅ confirma |
| **Experience matches**: cada requisito da vaga ligado à experiência que o comprova | **Novo**: base da regra "nunca inventar". Requisito sem experiência vira achado "falta X" | ➕ propor na spec |
| **Diff antes/depois** em tela de revisão | Mostrar o antes/depois em cada sugestão da tela Adaptar | ➕ pequeno ajuste |
| **Melhoria por área** (resumo, experiência, habilidades...) com progresso | Agrupar achados e sugestões por seção, com "x de y resolvidos" | ➕ pequeno ajuste |
| Faixas de nota (85/70) e 3 dimensões | Mostrar faixa + decomposição (já temos regras × IA) | ✅ alinhado |
| Checklist por vaga | Depois do MVP (ex.: "CV adaptado ✓, candidatura enviada ✓") | ⏳ depois |
| Vaga por link + `enrich` | MVP: colar texto. Raspagem fica fora (decidido) | ⏳ depois |
| Onboarding de 23 etapas, paywall no meio, ofertas de retenção | **Não fazer.** Primeiro uso = login → CV → vaga. Nada bloqueia o download | 🚫 anti-padrão |
