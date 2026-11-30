import { z } from 'zod'
import type { Acao } from '../acoes.ts'

const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'data no formato AAAA-MM')
  .describe('Data no formato AAAA-MM, ex.: 2021-03')

/** Mesmo formato do tipo `Cv` do app (src/dominio/tipos.ts), sem o texto original. */
export const esquemaCv = z.object({
  contato: z.object({
    nome: z.string(),
    email: z.string(),
    telefone: z.string(),
    local: z.string(),
    linkedin: z.string().optional(),
  }),
  resumo: z.string(),
  experiencias: z.array(
    z.object({
      cargo: z.string(),
      empresa: z.string(),
      inicio: mes,
      fim: mes.nullable(),
      bullets: z.array(z.string()),
    }),
  ),
  formacao: z.array(
    z.object({ curso: z.string(), instituicao: z.string(), conclusao: z.string().optional() }),
  ),
  habilidades: z.array(z.string()),
  idiomas: z.array(z.string()).optional(),
})

const SISTEMA = `Você organiza currículos em seções. Regras:
- Copie o texto do currículo. Não invente, não resuma, não melhore e não traduza nada.
- Cada bullet de experiência é uma frase do currículo, como está escrita (sem o marcador "•" ou "-").
- Datas no formato AAAA-MM. Só o ano? Use o mês 01. Emprego atual ("atual", "presente", "o momento"): fim = null.
- Campo que não existe no currículo: texto vazio "" (ou lista vazia). Nunca preencha com suposições.
- Habilidades e idiomas: um item por ferramenta/competência/idioma, como aparecem no texto.
- Resumo: o parágrafo de apresentação/objetivo, se houver; senão "".`

export const extrairCv: Acao<{ texto: string }, z.infer<typeof esquemaCv>> = {
  entrada: z.object({ texto: z.string().trim().min(50).max(40_000) }),
  saida: esquemaCv,
  montar: ({ texto }) => ({
    sistema: SISTEMA,
    mensagem: `Currículo:\n"""\n${texto}\n"""`,
    esforco: 'baixo',
  }),
}
