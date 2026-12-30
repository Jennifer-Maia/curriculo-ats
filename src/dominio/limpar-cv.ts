import { semMarcador } from './texto'
import type { Cv } from './tipos'

/** Tira linhas vazias e espaços sobrando antes de salvar. */
export function limparCv(cv: Cv): Cv {
  const lista = (xs: string[]) => xs.map((x) => semMarcador(x).trim()).filter(Boolean)
  return {
    ...cv,
    experiencias: cv.experiencias.map((e) => ({ ...e, bullets: lista(e.bullets) })),
    habilidades: lista(cv.habilidades),
    idiomas: lista(cv.idiomas ?? []),
    ...(cv.projetos && {
      projetos: cv.projetos
        .map((p) => ({ ...p, bullets: lista(p.bullets) }))
        .filter((p) => p.nome.trim() || p.bullets.length > 0),
    }),
    ...(cv.cursos && { cursos: cv.cursos.filter((c) => c.nome.trim()) }),
  }
}
