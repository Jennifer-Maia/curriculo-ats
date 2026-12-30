/** Regras de texto comuns às ações que escrevem no CV. */

/** Nível honesto (spec 0012): o exagero mais comum é de nível, não de fato. */
export const REGRA_NIVEL = `- Palavras de nível ou intensidade (especialista, expert, sênior, avançado, domínio, profundo,
  sólida/vasta experiência, referência) só se o próprio CV usar essa palavra para aquele assunto.
  Para o que a pessoa conhece pouco, use "conhecimentos em" ou "noções de". Impacto forte só no que é verdade.
- Autoria: mantenha o papel exato da pessoa. "Ajudei a", "participei", "apoiei", "em conjunto com" NUNCA viram
  "estruturei", "criei", "defini", "implantei", "liderei" ou "fui responsável por", nem no resumo. Trabalho em equipe
  continua em equipe. Um item no singular ("um relatório") não vira plural. Mentira que soa bem é proibida.
- Não explique COMO algo foi feito nem acrescente consequência ("através de…", "garantindo…") se o CV não disser.
- Cada ferramenta fica na experiência em que o CV a cita. Não leve ferramenta de um emprego para outro.
- Não comece o texto com marcador ("-", "•").`

/** Resumo que valoriza sem mentir (spec 0020). */
export const REGRA_RESUMO = `- Resumo: 3 a 4 frases, 50 a 90 palavras, sem "eu". Ordem: (1) o que a pessoa já faz e com quais ferramentas;
  (2) 1 ou 2 resultados com número, copiados do CV com o mesmo papel; (3) outra experiência que atenda ao que se pede;
  (4) um projeto, dito como projeto, se cobrir algo que os empregos não cobrem.
  Nunca diminua a pessoa: proibido "em transição", "em busca de", "aspirante", "iniciante", mesmo que o resumo atual diga
  isso ou a vaga seja júnior. Fale do que ela já fez. Evite lista solta de ferramentas e frases que servem para qualquer um.`
