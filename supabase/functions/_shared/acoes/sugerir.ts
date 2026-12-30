import { z } from 'zod'
import type { Acao } from '../acoes.ts'
import { esquemaCv } from './extrair-cv.ts'
import { linhasExtras } from './texto-cv.ts'
import { REGRA_NIVEL, REGRA_RESUMO } from './regras.ts'

const entrada = z.object({
  cv: esquemaCv,
  vaga: z.object({
    cargo: z.string(),
    obrigatorios: z.array(z.string()),
    desejaveis: z.array(z.string()),
    palavrasChave: z.array(z.string()),
  }),
  /** Requisitos com prova real no CV (já conferidos pelo app). */
  comprovados: z.array(z.object({ requisito: z.string(), trechos: z.array(z.string()) })),
  /** Requisitos que o CV não comprova: nunca podem entrar no texto. */
  faltas: z.array(z.string()),
  /** Fatos que a pessoa confirmou nas "Perguntas desta vaga" (spec 0015). */
  fatos: z
    .array(
      z.object({
        assunto: z.string().max(200),
        nivel: z.enum(['sim', 'pouco', 'nao']),
        resposta: z.string().max(600),
        experiencia: z.number().int(),
      }),
    )
    .max(100)
    .default([]),
})

const saida = z.object({
  sugestoes: z
    .array(
      z.object({
        tipo: z.enum(['resumo', 'bullet', 'habilidades']),
        experiencia: z.number().int(),
        bullet: z.number().int(),
        depois: z.string(),
        motivo: z.string(),
        ganho: z.number().int().min(0).max(20),
      }),
    )
    .max(15),
})

const SISTEMA = `Você adapta um currículo (CV) para uma vaga, para passar em filtros ATS sem mentir.
Proponha de 4 a 12 mudanças, uma por item:
- tipo "resumo" (sempre inclua): reescreva o resumo destacando o que o CV comprova e que a vaga pede.
- tipo "bullet": reescreva UMA conquista, indicando "experiencia" e "bullet" pelos números [exp N, bullet M].
- tipo "habilidades": a lista de habilidades reordenada (mais relevantes para a vaga primeiro), um item por linha.
  Pode renomear para o termo da vaga só se for a mesma coisa (ex.: "Git" → "Git/GitHub" se o CV citar GitHub).
Regras que você NUNCA pode quebrar:
- Não invente números, ferramentas, empresas, cargos, datas, certificações ou responsabilidades.
- Use só fatos que já estão no CV ou nos "Fatos confirmados pela pessoa". Pode trocar palavras por sinônimos usados na vaga.
- Fatos confirmados: use as palavras e números da resposta, na experiência indicada. "sei um pouco" = só
  "noções de"/"conhecimentos em". "não tenho" = proibido, como as faltas.
- Os requisitos em "Faltas" não podem aparecer em nenhum texto.
- Não troque o cargo/título da pessoa.
- Mantenha os números do texto original e todas as habilidades da lista (só mude a ordem).
- Ferramenta que a vaga pede, aparece nas experiências ou projetos e não está em Habilidades: acrescente à lista.
- Projeto pessoal não é emprego: ao citar, deixe claro que é projeto.
${REGRA_NIVEL}
${REGRA_RESUMO}
Para cada mudança: "motivo" curto (qual requisito ou palavra-chave da vaga ela atende) e "ganho"
(0–20, pontos estimados na nota ATS). Use -1 em experiencia/bullet quando não se aplicar.`

export const sugerir: Acao<z.infer<typeof entrada>, z.infer<typeof saida>> = {
  entrada,
  saida,
  podeReserva: true,
  montar: ({ cv, vaga, comprovados, faltas, fatos = [] }) => ({
    sistema: SISTEMA,
    mensagem: [
      `Vaga: ${vaga.cargo}`,
      `Obrigatórios:\n- ${vaga.obrigatorios.join('\n- ') || '(nenhum)'}`,
      `Desejáveis:\n- ${vaga.desejaveis.join('\n- ') || '(nenhum)'}`,
      `Palavras-chave: ${vaga.palavrasChave.join(', ') || '(nenhuma)'}`,
      '',
      'Requisitos comprovados no CV (com os trechos):',
      ...comprovados.map((c) => `- ${c.requisito}: ${c.trechos.map((t) => `"${t}"`).join(' / ')}`),
      '',
      `Faltas (não usar): ${faltas.join('; ') || '(nenhuma)'}`,
      '',
      'Fatos confirmados pela pessoa:',
      ...(fatos.length
        ? fatos.map(
            (f) =>
              `- ${f.assunto} (${f.nivel === 'sim' ? 'é verdade' : f.nivel === 'pouco' ? 'sei um pouco' : 'não tenho'})` +
              `${f.experiencia >= 0 ? ` [exp ${f.experiencia}]` : ''}${f.resposta.trim() ? `: ${f.resposta.trim()}` : ''}`,
          )
        : ['(nenhum)']),
      '',
      'CV:',
      `Resumo: ${cv.resumo}`,
      ...cv.experiencias.flatMap((e, i) => [
        `Experiência ${i}: ${e.cargo} — ${e.empresa} (${e.inicio} a ${e.fim ?? 'atual'})`,
        ...e.bullets.map((b, j) => `  [exp ${i}, bullet ${j}] ${b}`),
      ]),
      `Habilidades: ${cv.habilidades.join(', ')}`,
      `Formação: ${cv.formacao.map((f) => `${f.curso} — ${f.instituicao}`).join('; ')}`,
      ...linhasExtras(cv),
    ].join('\n'),
    esforco: 'medio',
  }),
}
