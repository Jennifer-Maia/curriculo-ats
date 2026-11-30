import { checarSugestao } from './nunca-inventar'
import { contemTermo } from './texto'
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
