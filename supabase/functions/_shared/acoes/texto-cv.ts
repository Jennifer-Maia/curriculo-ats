import type { z } from 'zod'
import type { esquemaCv } from './extrair-cv.ts'

/** Projetos e cursos como contexto nos pedidos (a IA pode citar esses fatos, mas não reescreve os itens). */
export const linhasExtras = (cv: z.infer<typeof esquemaCv>): string[] => [
  ...(cv.titulo?.trim() ? [`Título: ${cv.titulo}`] : []),
  ...(cv.projetos ?? []).flatMap((p) => [`Projeto (pessoal, não é emprego): ${p.nome}`, ...p.bullets.map((b) => `  - ${b}`)]),
  ...(cv.cursos?.length ? [`Cursos: ${cv.cursos.map((c) => `${c.nome} — ${c.instituicao}`).join('; ')}`] : []),
]
