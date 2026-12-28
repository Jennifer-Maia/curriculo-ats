import { contemTermo, normalizar } from './texto'
import type { Cv, LigacaoIA, StatusRequisito, TrechoCv } from './tipos'

/**
 * Requisitos × experiência (spec 0001, critério 8). A IA liga cada requisito a trechos do CV base;
 * este código confere que cada trecho existe de verdade. Trecho inventado é descartado, e requisito
 * sem trecho real fica como "falta". Todo requisito da vaga aparece no resultado.
 */
export type { LigacaoIA, StatusRequisito, TrechoCv } from './tipos'
export type Requisito = { indice: number; texto: string; obrigatorio: boolean }
export type RequisitoConferido = {
  requisito: string
  obrigatorio: boolean
  status: StatusRequisito
  trechos: TrechoCv[]
}

/** Trecho menor que isto só prova algo se for uma habilidade inteira da lista (ex.: "SQL", "AWS"). */
const MINIMO_CARACTERES = 4

export function requisitosDaVaga(v: { obrigatorios: string[]; desejaveis: string[] }): Requisito[] {
  return [
    ...v.obrigatorios.map((texto) => ({ texto, obrigatorio: true })),
    ...v.desejaveis.map((texto) => ({ texto, obrigatorio: false })),
  ].map((r, indice) => ({ indice, ...r }))
}

const comparavel = (t: string) => normalizar(t).replace(/\s+/g, ' ').trim()

/** Todo o texto do CV base, um item por campo, já pronto para comparar. */
function textosDoCv(cv: Cv): string[] {
  return [
    cv.titulo ?? '',
    cv.resumo,
    ...cv.experiencias.flatMap((e) => [e.cargo, e.empresa, ...e.bullets]),
    ...cv.formacao.flatMap((f) => [f.curso, f.instituicao]),
    ...cv.habilidades,
    ...(cv.idiomas ?? []),
    ...(cv.projetos ?? []).flatMap((p) => [p.nome, ...p.bullets]),
    ...(cv.cursos ?? []).flatMap((c) => [c.nome, c.instituicao]),
  ]
    .filter(Boolean)
    .map(comparavel)
}

/** O trecho existe de verdade no CV base? Palavras inteiras ("Java" não casa com "JavaScript"). */
export function trechoExisteNoCv(cv: Cv, trecho: string): boolean {
  const t = comparavel(trecho)
  if (t.length < MINIMO_CARACTERES) return t !== '' && cv.habilidades.some((h) => comparavel(h) === t)
  return textosDoCv(cv).some((campo) => contemTermo(campo, t))
}

export function conferirLigacoes(requisitos: Requisito[], ligacoes: LigacaoIA[], cv: Cv): RequisitoConferido[] {
  const existe = (trecho: string) => trechoExisteNoCv(cv, trecho)

  return requisitos.map((r) => {
    const ligacao = ligacoes.find((l) => l.indice === r.indice)
    const trechos = (ligacao?.trechos ?? []).filter((t) => existe(t.trecho))
    const status: StatusRequisito = ligacao && trechos.length > 0 ? ligacao.status : 'falta'
    return { requisito: r.texto, obrigatorio: r.obrigatorio, status, trechos: status === 'falta' ? [] : trechos }
  })
}
