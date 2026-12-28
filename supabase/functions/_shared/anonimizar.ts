/** Tira dados pessoais antes de mandar para IAs que podem treinar com o conteúdo (ADR 0003). */
export const MARCA = '[removido]'

const MESES = 'janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro'
const NOME = String.raw`\p{Lu}[\p{L}'.-]*(?:\s+(?:d[aeo]s?\s+|e\s+)?\p{Lu}[\p{L}'-]*)`
const PREPOSICAO = String.raw`(?:d[aeo]s?\s+)`

const PADROES = [
  /https?:\/\/\S+/gi,
  /\bwww\.\S+/gi,
  /\b[\w-]+(?:\.[\w-]+)*\.(?:github\.io|gitlab\.io|vercel\.app|netlify\.app|notion\.site|wixsite\.com)\S*/gi,
  /\b(?:www\.)?(?:linkedin|github|gitlab)\.com\/\S+/gi,
  /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.\p{L}{2,}/giu,
  /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-\d{2}(?!\d)/g, // CPF com traço
  /(?<!\d)\d{3}([ .])\d{3}\1\d{3}[ -]\d{2}(?!\d)/g, // CPF com espaços
  /\bRG\b[\s:nº°.]*[\dxX][\dxX.-]{4,}/gi,
  // Data completa (nascimento). Com ponto só com ano de 4 dígitos, para não confundir com versão (3.11.10).
  /(?<!\d)\d{1,2}([/-])\d{1,2}\1(?:\d{4}|\d{2})(?!\d)/g,
  /(?<!\d)\d{1,2}\.\d{1,2}\.(?:19|20)\d{2}(?!\d)/g,
  /(?<!\d)(?:19|20)\d{2}-\d{2}-\d{2}(?!\d)/g,
  new RegExp(`(?<!\\d)\\d{1,2}º? de (?:${MESES}) de \\d{4}`, 'gi'),
  // Endereço
  new RegExp(
    String.raw`(?<!\p{L})(?:[Rr]ua|RUA|[Aa]venida|AVENIDA|[Aa]v\.?|[Tt]ravessa|[Aa]lameda|[Rr]odovia|[Pp]raça)\s+${PREPOSICAO}?\p{Lu}[\p{L}'.]*(?:\s+${PREPOSICAO}?\p{Lu}[\p{L}'.]*)*(?:,?\s*(?:n[º°.]*\s*)?\d{1,5})?`,
    'gu',
  ),
  // Nome de quem recruta, depois de uma pista
  new RegExp(
    String.raw`(?<=(?:[Rr]ecrutadora?|[Rr]ecruiter|[Hh]eadhunter|[Ff]al(?:e|ar) com|[Cc]ontato|(?:[Pp]ublicad|[Pp]ostad)[ao] por):?\s+(?:(?:a|o)\s+)?)${NOME}{1,4}`,
    'gu',
  ),
  /(?<!\d)\d{5}-\d{3}(?!\d)/g, // CEP
  /(?:\+?55[\s.-]?)?(?:\(\d{2}\)|(?<!\d)\d{2})[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/g, // telefone com DDD
  /(?<!\d)9\d{4}[\s-]\d{4}(?!\d)/g, // celular sem DDD
  /(?<!\d)\d{10,13}(?!\d)/g, // CPF ou telefone só com dígitos
]
const LIGACOES = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
const LUGARES_COMUNS = new Set(['brasil', 'brazil', 'remoto', 'híbrido', 'presencial'])
const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '')
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Cópia da entrada sem dados pessoais. O nome vem do contato do CV. */
export function anonimizar<T>(entrada: T): T {
  const contato = (entrada as { cv?: { contato?: Record<string, unknown> } })?.cv?.contato ?? {}
  const partes = String(contato.nome ?? '')
    .split(/[^\p{L}]+/u)
    .filter((p) => p.length > 1 && !LIGACOES.has(p.toLowerCase()))
  const proprios = [...new Set(partes.flatMap((p) => [p.normalize('NFC'), semAcento(p)]))]
  // Link só com a palavra ("GitHub") não identifica ninguém, e tirá-lo apagaria a ferramenta do texto.
  const valores = Object.entries(contato)
    .filter(([k, v]) => !(['linkedin', 'github', 'portfolio'].includes(k) && !String(v).includes('.')))
    .map(([, v]) => v)
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 2)
  // "São Paulo - SP, Brasil" também precisa pegar só "São Paulo".
  const lugares = String(contato.local ?? '')
    .split(/[-–,/|()]/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !LUGARES_COMUNS.has(l.toLowerCase()))
  const literais = [...new Set([...valores, ...lugares.flatMap((l) => [l.normalize('NFC'), semAcento(l)])])]
  const regras = [
    ...literais.map((v) => new RegExp(`(?<![\\p{L}\\d])${escapar(v.trim())}(?![\\p{L}\\d])`, 'giu')),
    ...PADROES,
    // Site ou perfil com o nome grudado (anasouza.dev, @anasouza). Só com partes longas, para não pegar outras palavras.
    ...proprios
      .filter((p) => p.length > 3)
      .flatMap((p) => [
        new RegExp(`[\\w.-]*${escapar(p)}[\\w-]*\\.(?:com|dev|io|me|net|app|br|tech|site)\\S*`, 'giu'),
        new RegExp(`@[\\w.]*${escapar(p)}[\\w.]*`, 'giu'),
      ]),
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
          : k === 'link' && v
            ? MARCA
            : andar(v),
      ]),
    )
  }
  return andar(entrada) as T
}
