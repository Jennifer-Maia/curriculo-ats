import { z } from 'zod'
import type { Acao } from '../acoes.ts'
import { esquemaCv } from './extrair-cv.ts'

const entrada = z.object({
  cv: esquemaCv,
  requisitos: z
    .array(z.object({ indice: z.number().int().min(0), texto: z.string().min(1), obrigatorio: z.boolean() }))
    .min(1)
    .max(80),
})

const saida = z.object({
  ligacoes: z.array(
    z.object({
      indice: z.number().int(),
      status: z.enum(['comprovado', 'parcial', 'falta']),
      trechos: z.array(
        z.object({
          secao: z.enum(['resumo', 'experiencia', 'formacao', 'habilidades', 'idiomas', 'projetos', 'cursos']),
          trecho: z.string(),
        }),
      ),
    }),
  ),
})

const SISTEMA = `Você compara requisitos de uma vaga com um currículo (CV). Para cada requisito:
- Procure no CV trechos que comprovem o requisito. Copie cada trecho exatamente como está no CV
  (letra por letra; pode ser um bullet inteiro, uma habilidade ou parte de uma frase). Nunca reescreva.
- Projeto pessoal ou curso prova conhecimento. Se o requisito pede experiência profissional ou anos, é "parcial".
- status "comprovado": o CV mostra o requisito claramente.
- status "parcial": o CV mostra algo relacionado (tecnologia parecida, nível menor, uso indireto).
- status "falta": o CV não mostra nada; trechos = [].
- Não invente nem suponha experiência que não está escrita.
Devolva uma ligação para cada requisito, usando o mesmo "indice".`

export const ligarRequisitos: Acao<z.infer<typeof entrada>, z.infer<typeof saida>> = {
  entrada,
  saida,
  podeReserva: true,
  montar: ({ cv, requisitos }) => ({
    sistema: SISTEMA,
    mensagem: [
      'CV (JSON):',
      JSON.stringify(cv, null, 1),
      '',
      'Requisitos da vaga:',
      ...requisitos.map((r) => `${r.indice}. ${r.texto}${r.obrigatorio ? '' : ' (desejável)'}`),
    ].join('\n'),
    esforco: 'medio',
  }),
}
