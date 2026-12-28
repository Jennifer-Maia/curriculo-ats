import { checarSugestao } from './nunca-inventar'
import { contemTermo, normalizar } from './texto'
import { textoDoCv } from './nota-regras'
import type { Cv } from './tipos'

export type AlertaExtracao = { secao: string; trecho: string; faltando: string[] }

type Trecho = { secao: string; trecho: string | undefined; tipo: 'item' | 'frase' }

/**
 * Depois que a IA separa o CV em seções, confere se cada trecho existe no texto colado.
 * - Item curto (habilidade, cargo, empresa…): precisa aparecer inteiro no original.
 * - Frase (resumo, bullets): cada número e termo próprio precisa existir no original.
 * Datas ficam de fora: são reformatadas de propósito (ex.: "mar/2021" → "2021-03").
 */
export function conferirExtracao(cv: Cv, textoOriginal: string): AlertaExtracao[] {
  const item = (secao: string, trecho?: string): Trecho => ({ secao, trecho, tipo: 'item' })
  const frase = (secao: string, trecho?: string): Trecho => ({ secao, trecho, tipo: 'frase' })

  const trechos: Trecho[] = [
    item('Contato', cv.contato.nome),
    frase('Contato', cv.contato.local),
    item('Contato', cv.contato.linkedin),
    item('Contato', cv.contato.github),
    item('Contato', cv.contato.portfolio),
    frase('Título', cv.titulo),
    frase('Resumo', cv.resumo),
    ...cv.experiencias.flatMap((e) => [
      item('Experiência', e.cargo),
      item('Experiência', e.empresa),
      ...e.bullets.map((b) => frase('Experiência', b)),
    ]),
    ...cv.formacao.flatMap((f) => [
      item('Formação', f.curso),
      item('Formação', f.instituicao),
      frase('Formação', f.conclusao),
    ]),
    ...cv.habilidades.map((h) => item('Habilidades', h)),
    ...(cv.idiomas ?? []).map((i) => item('Idiomas', i)),
    ...(cv.projetos ?? []).flatMap((p) => [
      item('Projetos', p.nome),
      item('Projetos', p.link),
      ...p.bullets.map((b) => frase('Projetos', b)),
    ]),
    ...(cv.cursos ?? []).flatMap((c) => [item('Cursos', c.nome), item('Cursos', c.instituicao)]),
  ]

  const alertas: AlertaExtracao[] = []
  for (const { secao, trecho, tipo } of trechos) {
    if (!trecho?.trim()) continue
    const faltando =
      tipo === 'item'
        ? contemTermo(textoOriginal, trecho) ? [] : [trecho]
        : checarSugestao(textoOriginal, trecho).faltando.map((f) => f.valor)
    if (faltando.length > 0) alertas.push({ secao, trecho, faltando })
  }
  return alertas
}

/** Palavras que não dizem se o conteúdo entrou (meses, "atual"). */
const NEUTRAS = new Set([
  'atual', 'presente', 'concluido', 'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto',
  'setembro', 'outubro', 'novembro', 'dezembro',
])
const MINIMO_PALAVRAS = 3
/** Parte das palavras da linha que pode faltar antes de avisar. */
const LIMITE_FALTANDO = 0.5

const palavrasFortes = (t: string) => (normalizar(t).match(/[a-z]{4,}/g) ?? []).filter((p) => !NEUTRAS.has(p))

/**
 * O caminho contrário (spec 0018): linhas do texto importado que não aparecem em nenhuma seção.
 * Sem isto, projetos e cursos sumiam do CV sem aviso.
 */
export function conferirOmissoes(cv: Cv, textoOriginal: string): string[] {
  const noCv = new Set(palavrasFortes(textoDoCv(cv)))
  return textoOriginal
    .split('\n')
    .map((l) => l.trim())
    .filter((linha) => {
      if (/^https?:\/\//i.test(linha)) return false
      const palavras = [...new Set(palavrasFortes(linha))]
      if (palavras.length < MINIMO_PALAVRAS) return false
      return palavras.filter((p) => !noCv.has(p)).length / palavras.length >= LIMITE_FALTANDO
    })
}
