/** Tira dados pessoais antes de mandar para IAs que podem treinar com o conteúdo (ADR 0003). */
export const MARCA = '[removido]'

const PADROES = [
  /https?:\/\/\S+/gi,
  /\b(?:www\.)?(?:linkedin|github|gitlab)\.com\/\S+/gi,
  /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.\p{L}{2,}/giu,
  /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-\d{2}(?!\d)/g, // CPF com traço
  /\bRG\b[\s:nº°.]*[\dxX][\dxX.-]{4,}/gi,
  /(?<!\d)\d{2}\/\d{2}\/\d{4}(?!\d)/g, // data completa (nascimento)
  /(?<!\d)\d{5}-\d{3}(?!\d)/g, // CEP
  /(?:\+?55[\s.-]?)?(?:\(\d{2}\)|(?<!\d)\d{2})[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/g, // telefone com DDD
  /(?<!\d)9\d{4}[\s-]\d{4}(?!\d)/g, // celular sem DDD
  /(?<!\d)\d{10,13}(?!\d)/g, // CPF ou telefone só com dígitos
]
const LIGACOES = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '')
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Cópia da entrada sem dados pessoais. O nome vem do contato do CV. */
export function anonimizar<T>(entrada: T): T {
  const contato = (entrada as { cv?: { contato?: Record<string, unknown> } })?.cv?.contato ?? {}
  const partes = String(contato.nome ?? '')
    .split(/[^\p{L}]+/u)
    .filter((p) => p.length > 1 && !LIGACOES.has(p.toLowerCase()))
  const proprios = [...new Set(partes.flatMap((p) => [p.normalize('NFC'), semAcento(p)]))]
  const literais = Object.values(contato).filter((v): v is string => typeof v === 'string' && v.trim().length > 2)
  const regras = [
    ...literais.map((v) => new RegExp(`(?<![\\p{L}\\d])${escapar(v.trim())}(?![\\p{L}\\d])`, 'giu')),
    ...PADROES,
    ...proprios.map((p) => new RegExp(`(?<![\\p{L}\\d])${escapar(p)}(?![\\p{L}\\d])`, 'giu')),
  ]
  const limpar = (t: string) => regras.reduce((s, r) => s.replace(r, MARCA), t.normalize('NFC'))

  const andar = (no: unknown): unknown => {
    if (typeof no === 'string') return limpar(no)
    if (Array.isArray(no)) return no.map(andar)
    if (no === null || typeof no !== 'object') return no
    return Object.fromEntries(
      Object.entries(no).map(([k, v]) => [
        k,
        k === 'contato' && v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([c, x]) => [c, x ? MARCA : x]))
          : andar(v),
      ]),
    )
  }
  return andar(entrada) as T
}
