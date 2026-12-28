import { z } from 'zod'
import type { Acao } from '../acoes.ts'
import { esquemaCv } from './extrair-cv.ts'
import { linhasExtras } from './texto-cv.ts'

/** Perguntas desta vaga (spec 0015): descobrir fatos verdadeiros que o CV não mostra. */
const entrada = z.object({
  cv: esquemaCv,
  vaga: z.object({
    cargo: z.string(),
    obrigatorios: z.array(z.string()),
    desejaveis: z.array(z.string()),
    palavrasChave: z.array(z.string()),
  }),
  lacunas: z.object({
    requisitos: z.array(
      z.object({ requisito: z.string(), obrigatorio: z.boolean(), status: z.enum(['comprovado', 'parcial', 'falta']) }),
    ),
    semNumero: z.array(z.object({ experiencia: z.number().int(), bullet: z.number().int(), texto: z.string() })),
  }),
  /** Assuntos que a pessoa já respondeu em outras vagas: não perguntar de novo. */
  jaRespondidos: z.array(z.string()).max(200),
})

const saida = z.object({
  perguntas: z
    .array(
      z.object({
        assunto: z.string(),
        requisito: z.string(),
        tipo: z.enum(['experiencia', 'resultado', 'contexto']),
        pergunta: z.string(),
        exemplo: z.string(),
        experiencia: z.number().int(),
      }),
    )
    .max(8),
})

const SISTEMA = `Você é uma recrutadora experiente ajudando uma pessoa a lapidar o currículo (CV) para UMA vaga,
para passar em filtros ATS e chamar a atenção de quem recruta. Faça de 3 a 8 perguntas curtas, em português
simples, para descobrir FATOS VERDADEIROS que o CV ainda não mostra e que esta vaga valoriza.
Prioridade:
1. Requisitos obrigatórios em falta ou parciais: se a pessoa já fez algo parecido, onde e como
   (tipo "experiencia"). Cite o requisito com as palavras da vaga.
2. Conquistas sem número ligadas à vaga: resultado medível (volume, tempo, %, pessoas, custo) (tipo "resultado").
   Indique a experiência pelo número [exp N].
3. Contexto que a vaga pede e o CV não diz: tamanho do time, ambiente, metodologia (tipo "contexto").
Regras:
- Uma coisa por pergunta. Seja específica desta vaga e deste CV, nunca genérica.
- Não sugira respostas e não presuma nada: a pessoa pode não ter. Nada de "você é especialista em…?".
- Não pergunte sobre assuntos da lista "Já respondidos".
- "exemplo": só o FORMATO de uma boa resposta, sem fatos (ex.: "Ex.: onde usei, o que fiz, resultado").
- "assunto": 1 a 4 palavras (ex.: "Airflow", "Resultado dos painéis").
- "requisito": o requisito da vaga atendido, igual ao texto da lista, ou "" se nenhum.
- "experiencia": índice da experiência [exp N] a que a pergunta se refere, ou -1.`

export const perguntarVaga: Acao<z.infer<typeof entrada>, z.infer<typeof saida>> = {
  entrada,
  saida,
  montar: ({ cv, vaga, lacunas, jaRespondidos }) => ({
    sistema: SISTEMA,
    mensagem: [
      `Vaga: ${vaga.cargo}`,
      `Obrigatórios:\n- ${vaga.obrigatorios.join('\n- ') || '(nenhum)'}`,
      `Desejáveis:\n- ${vaga.desejaveis.join('\n- ') || '(nenhum)'}`,
      `Palavras-chave: ${vaga.palavrasChave.join(', ') || '(nenhuma)'}`,
      '',
      'Requisitos que o CV não comprova:',
      ...(lacunas.requisitos.length
        ? lacunas.requisitos.map((r) => `- ${r.requisito} (${r.obrigatorio ? 'obrigatório' : 'desejável'}, ${r.status})`)
        : ['(nenhum)']),
      '',
      'Conquistas sem número:',
      ...(lacunas.semNumero.length
        ? lacunas.semNumero.map((b) => `- [exp ${b.experiencia}, bullet ${b.bullet}] ${b.texto}`)
        : ['(nenhuma)']),
      '',
      `Já respondidos (não perguntar): ${jaRespondidos.join(', ') || '(nenhum)'}`,
      '',
      'CV:',
      `Resumo: ${cv.resumo}`,
      ...cv.experiencias.flatMap((e, i) => [
        `Experiência ${i} [exp ${i}]: ${e.cargo} — ${e.empresa} (${e.inicio} a ${e.fim ?? 'atual'})`,
        ...e.bullets.map((b) => `  - ${b}`),
      ]),
      `Habilidades: ${cv.habilidades.join(', ')}`,
      ...linhasExtras(cv),
    ].join('\n'),
    esforco: 'medio',
  }),
}
