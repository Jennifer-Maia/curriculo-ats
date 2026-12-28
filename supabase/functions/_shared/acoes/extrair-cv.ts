import { z } from 'zod'
import type { Acao } from '../acoes.ts'

const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'data no formato AAAA-MM')
  .describe('Data no formato AAAA-MM, ex.: 2021-03')

const esquemaProjeto = z.object({ nome: z.string(), link: z.string().optional(), bullets: z.array(z.string()) })
const esquemaCurso = z.object({ nome: z.string(), instituicao: z.string(), conclusao: z.string().optional() })

/** Mesmo formato do tipo `Cv` do app (src/dominio/tipos.ts), sem o texto original. */
export const esquemaCv = z.object({
  contato: z.object({
    nome: z.string(),
    email: z.string(),
    telefone: z.string(),
    local: z.string(),
    linkedin: z.string().optional(),
    github: z.string().optional(),
    portfolio: z.string().optional(),
  }),
  titulo: z.string().optional(),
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
  projetos: z.array(esquemaProjeto).optional(),
  cursos: z.array(esquemaCurso).optional(),
})

/** Na importação, projetos e cursos são obrigatórios (lista vazia se não houver), para a IA não esquecer. */
const esquemaExtraido = esquemaCv.extend({ projetos: z.array(esquemaProjeto), cursos: z.array(esquemaCurso) })

const SISTEMA = `Você organiza currículos em seções. Regras:
- Copie o texto do currículo. Não invente, não resuma, não melhore e não traduza nada.
- Cada bullet de experiência é uma frase do currículo, como está escrita (sem o marcador "•" ou "-").
- Datas no formato AAAA-MM. Só o ano? Use o mês 01. Emprego atual ("atual", "presente", "o momento"): fim = null.
- Campo que não existe no currículo: texto vazio "" (ou lista vazia). Nunca preencha com suposições.
- Habilidades e idiomas: um item por ferramenta/competência/idioma, como aparecem no texto.
- Título: a linha de título profissional logo abaixo do nome, se houver; senão "".
- Experiências: todo trabalho com cargo e período, inclusive monitoria, voluntariado e atividades extracurriculares.
  Frase solta da experiência (promoção, "Tecnologias: …") vira um bullet dela.
- Projetos: cada projeto com nome, link e bullets (a linha "Tecnologias: …" vira um bullet).
- Formação: só formação acadêmica (técnico, graduação, pós). Cursos livres, bootcamps, acreditações e
  certificações vão em cursos; conclusao = a data como está escrita, ou "" se não houver.
- Links: use só endereços escritos no texto (podem estar no fim, em "Links do arquivo"). LinkedIn, GitHub e
  portfólio vão no contato; link de um projeto vai no projeto. Palavra sem endereço ("LinkedIn") não é link: "".
- Nada do currículo pode ficar de fora: toda informação precisa ir para alguma seção.
- Resumo: o parágrafo de apresentação/objetivo, se houver; senão "".`

export const extrairCv: Acao<{ texto: string }, z.infer<typeof esquemaExtraido>> = {
  entrada: z.object({ texto: z.string().trim().min(50).max(40_000) }),
  saida: esquemaExtraido,
  montar: ({ texto }) => ({
    sistema: SISTEMA,
    mensagem: `Currículo:\n"""\n${texto}\n"""`,
    esforco: 'baixo',
  }),
}
