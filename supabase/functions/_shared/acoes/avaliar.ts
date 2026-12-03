import { z } from 'zod'
import type { Acao } from '../acoes.ts'
import { esquemaCv } from './extrair-cv.ts'

const entrada = z.object({
  cv: esquemaCv,
  vaga: z.object({
    cargo: z.string(),
    obrigatorios: z.array(z.string()),
    desejaveis: z.array(z.string()),
    palavrasChave: z.array(z.string()),
  }),
})

const saida = z.object({
  nota: z.number().int().min(0).max(100),
  resumo: z.string(),
  achados: z
    .array(
      z.object({
        severidade: z.enum(['alta', 'media', 'baixa']),
        secao: z.enum(['contato', 'resumo', 'experiencia', 'formacao', 'habilidades', 'geral']),
        mensagem: z.string(),
        trecho: z.string(),
      }),
    )
    .max(15),
})

const SISTEMA = `Você é recrutador(a) técnico(a) e avalia um currículo (CV) para uma vaga.
- nota (0–100): quanto a EXPERIÊNCIA do CV se encaixa na vaga em sentido (sinônimos, contexto, senioridade,
  responsabilidades parecidas). Não conte palavras-chave literais: isso já é medido por outro sistema.
- resumo: 1–2 frases, em português, sobre a aderência.
- achados: até 10 pontos que fariam o CV render mais PARA ESTA VAGA, por seção do CV
  (resumo genérico, conquista relevante escondida, experiência que conversa com a vaga mas está mal descrita…).
  Em "trecho", copie exatamente a parte do CV a que o achado se refere ("" se for geral).
- Não invente experiência. Se algo da vaga não existe no CV, o achado é "não aparece no CV", nunca "adicione X".`

export const avaliar: Acao<z.infer<typeof entrada>, z.infer<typeof saida>> = {
  entrada,
  saida,
  podeReserva: true,
  montar: ({ cv, vaga }) => ({
    sistema: SISTEMA,
    mensagem: [
      `Vaga: ${vaga.cargo}`,
      `Obrigatórios:\n- ${vaga.obrigatorios.join('\n- ') || '(nenhum)'}`,
      `Desejáveis:\n- ${vaga.desejaveis.join('\n- ') || '(nenhum)'}`,
      `Palavras-chave: ${vaga.palavrasChave.join(', ') || '(nenhuma)'}`,
      '',
      'CV (JSON):',
      JSON.stringify(cv, null, 1),
    ].join('\n'),
    esforco: 'medio',
  }),
}
