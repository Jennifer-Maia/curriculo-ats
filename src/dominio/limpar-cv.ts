import type { Cv } from './tipos'

/** Tira linhas vazias e espaços sobrando antes de salvar. */
export function limparCv(cv: Cv): Cv {
  const lista = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean)
  return {
    ...cv,
    experiencias: cv.experiencias.map((e) => ({ ...e, bullets: lista(e.bullets) })),
    habilidades: lista(cv.habilidades),
    idiomas: lista(cv.idiomas ?? []),
  }
}
