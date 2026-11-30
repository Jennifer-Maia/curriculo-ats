# Spec 0002 — Melhorar CV base (sem vaga)

Status: proposta (implementada no PR da issue #31; ajustes bem-vindos) · Data: 2026-11-30
Base: [spec 0001](0001-mvp.md), issue #31, ideia "melhoria por área" do [estudo do JobStep](../referencias/estudo-rea-jobstep-2026-11-28.md).

## Objetivo

Deixar o **CV base** mais forte antes de qualquer vaga: frases fracas, bullets sem número, seções
faltando. **Nunca inventar**: quando falta um fato (número, prazo, tamanho), o app **pergunta** em vez de supor.

## Fluxo

1. Meu CV base → botão **"Melhorar meu CV"** → tela **Melhorar CV base**.
2. Na hora, sem IA, o app mostra o **diagnóstico por seção** (código determinístico, testável):

   | Seção | O que confere |
   |---|---|
   | Contato | e-mail, telefone, cidade, LinkedIn |
   | Resumo | vazio; curto (< 25 palavras); longo (> 90 palavras) |
   | Experiência | sem bullets; bullet sem número; começo fraco ("Responsável por", "Auxiliei", "Participei"…); bullet longo (> 35 palavras); mais de 6 bullets |
   | Formação | vazia |
   | Habilidades | menos de 5; mais de 25 |

3. **"Gerar melhorias"** chama a IA (`melhorar-cv`), que devolve até 12 itens (resumo, um bullet ou
   habilidades). Cada item tem o **problema**, uma **versão melhor só com fatos do CV** e, quando
   ajudaria ter um dado que o CV não tem, uma **pergunta** (ex.: "Quantos chamados por semana, em média?").
4. Cada item: **antes/depois**, Aceitar / Editar / Recusar (como no Adaptar). Se houver pergunta, a
   pessoa pode **responder** → a IA (`reescrever-com-resposta`) reescreve usando a resposta.
5. **Progresso por seção** ("Experiência: 2 de 5").
6. **Aceitar grava direto no CV base** (o texto importado original não muda).

## Regra "nunca inventar"

- Toda versão nova passa pela checagem do ticket 12. Fonte de fatos = CV base + texto importado +
  **respostas que a pessoa deu**. Fato fora disso → item **bloqueado** ("precisa de confirmação").
- A IA nunca coloca número que não esteja no CV ou na resposta; se precisa de número, pergunta.
- Seção que falta (ex.: Formação vazia) vira orientação "complete em Meu CV base", nunca texto gerado.

## Dados

Nova tabela `melhorias_cv` (uma linha por rodada, com RLS): `itens` (JSON com os itens e o estado de
cada um), `criado_em`. A tela abre na rodada mais recente. Item cujo "antes" não bate mais com o CV
base (porque o CV mudou) some da lista; quem quiser gera de novo.

## Fora desta spec

Chat livre por seção, nota geral do CV sem vaga, tradução.

## Critérios de aceite

1. O diagnóstico aparece sem IA e é igual para o mesmo CV (teste automatizado).
2. Item com número que não está no CV nem nas respostas é bloqueado (teste automatizado).
3. Responder a pergunta gera nova versão que pode usar o número respondido.
4. Aceitar atualiza o CV base e o progresso da seção.
