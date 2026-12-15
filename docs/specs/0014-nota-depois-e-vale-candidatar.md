# Spec 0014 — Nota depois da adaptação e "vale a pena se candidatar?"

Status: implementada · Data: 2026-12-15
Base: fix "nota do CV adaptado" (PR #62).

## Problema

1. Na tela Adaptar, a nota fica "70 → 70" mesmo aceitando sugestões. Motivo: a estimativa sem IA
   mantém fixos os requisitos (medidos no CV base) e a avaliação da IA (40% da nota). Só sobem
   palavras-chave e números, que pesam pouco. A nota real só aparecia num botão pequeno
   ("Reanalisar"), que não ficava salva.
2. O app não diz **a partir de que nota vale a pena se candidatar**.

## Solução

### Nota depois (de verdade)

- O cartão da nota mostra **Antes** (CV base) e **Depois** (CV adaptado).
- "Depois" é a análise completa do CV adaptado: requisitos × experiência de novo + nova avaliação da
  IA (2 chamadas, as mesmas de "Analisar"). Botão principal **"Calcular nota depois da adaptação"**,
  ativo quando há pelo menos uma sugestão aceita ou editada.
- A nota "depois" fica **salva** na versão (coluna nova `cv_versoes.nota_completa`) e aparece ao abrir
  de novo e na lista de candidaturas. Se você mudar alguma sugestão, ela é apagada e o botão volta
  ("Recalcular"), para nunca mostrar uma nota de outro texto.
- A estimativa sem IA continua só como linha pequena ("estimativa rápida, sem IA").

### Vale a pena se candidatar?

Referência: ferramentas de ATS (ex.: Jobscan) recomendam **75% ou mais** de compatibilidade.

| Nota | Veredito |
|---|---|
| 85+ | **Candidate-se já** — boas chances de passar no filtro |
| 75–84 | **Vale a pena se candidatar** |
| 60–74 | **Dá para tentar** — o filtro pode barrar; responda as perguntas e adapte para passar de 75 |
| < 60 | **Chance baixa** — se não for prioridade, foque em outras vagas |

Se faltar **mais da metade dos requisitos obrigatórios**, o veredito não passa de "Dá para tentar",
mesmo com nota alta (o recrutador barra mesmo que o robô deixe passar).

Aparece na tela da vaga (com a nota do CV base) e no Adaptar (com a nota depois, se houver).

## Critérios de aceite

1. Faixas e trava dos obrigatórios (teste do domínio).
2. "Calcular nota depois" chama a análise com o CV adaptado, mostra antes → depois e salva (teste).
3. Mudar uma sugestão apaga a nota depois (teste). Nota salva aparece ao reabrir (teste).
4. Candidaturas mostram a nota depois quando existe (teste).
