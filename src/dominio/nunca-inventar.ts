/**
 * Checagem "nunca inventar" (spec 0001): todo fato de um texto sugerido precisa existir no CV base.
 * Código determinístico, sem IA. Fatos checados:
 * - números (quantidades, porcentagens, anos), ignorando separador de milhar;
 * - termos próprios (ferramentas, empresas, cargos): palavras com maiúscula no meio da frase, ou com
 *   cara técnica em qualquer posição (ponto, número, #, +, maiúscula interna).
 * Comparação ignora maiúsculas, acentos e plural simples ("KPIs" = "KPI").
 */
export type FatoFaltando = { tipo: 'numero' | 'termo'; valor: string }
export type ResultadoChecagem = { aprovada: boolean; faltando: FatoFaltando[] }

const NUMERO = /\d+(?:[.,]\d+)*/g
const PALAVRA = /[\p{L}\d][\p{L}\d.+#_-]*/gu

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** "1.200.000" e "1200000" → "1200000"; "1,5" → "1.5". */
function normalizarNumero(bruto: string): string {
  const partes = bruto.split(/[.,]/)
  const ehMilhar = partes.length > 1 && partes.slice(1).every((p) => p.length === 3)
  if (ehMilhar) return partes.join('')
  return bruto.replace(',', '.')
}

function numerosDe(texto: string): string[] {
  return [...texto.matchAll(NUMERO)].map((m) => m[0])
}

function semPontuacaoFinal(palavra: string): string {
  return palavra.replace(/[.\-_]+$/, '')
}

function temCaraTecnica(palavra: string): boolean {
  return /[\d.#+_]/.test(palavra) || /\p{Lu}/u.test(palavra.slice(1))
}

/** Termos próprios do texto, na ordem em que aparecem. */
function termosDe(texto: string): string[] {
  const termos: string[] = []
  // Frase nova começa no início do texto, depois de . ! ? : ; ou quebra de linha (ou marcador "-").
  for (const m of texto.matchAll(PALAVRA)) {
    const palavra = semPontuacaoFinal(m[0])
    if (!palavra || /^\d/.test(palavra)) continue
    if (!/\p{Lu}/u.test(palavra) && !temCaraTecnica(palavra)) continue
    const antes = texto.slice(0, m.index).trimEnd()
    const inicioDeFrase = antes === '' || /[.!?:;\n•-]$/.test(antes)
    if (inicioDeFrase && !temCaraTecnica(palavra)) continue
    termos.push(palavra)
  }
  return termos
}

function palavrasDoCv(cvNormalizado: string): Set<string> {
  const palavras = new Set<string>()
  for (const m of cvNormalizado.matchAll(PALAVRA)) palavras.add(semPontuacaoFinal(m[0]))
  return palavras
}

function termoExiste(termo: string, palavras: Set<string>): boolean {
  const t = normalizar(termo)
  if (palavras.has(t)) return true
  if (t.endsWith('s') && palavras.has(t.slice(0, -1))) return true // KPIs → KPI
  return palavras.has(`${t}s`) // Dashboard → Dashboards
}

export function checarSugestao(cvBase: string, textoNovo: string): ResultadoChecagem {
  const numerosCv = new Set(numerosDe(cvBase).map(normalizarNumero))
  const palavrasCv = palavrasDoCv(normalizar(cvBase))

  const faltando: FatoFaltando[] = []
  const vistos = new Set<string>()
  const registrar = (fato: FatoFaltando, chave: string) => {
    if (vistos.has(chave)) return
    vistos.add(chave)
    faltando.push(fato)
  }

  // Mantém a ordem de aparição no texto, misturando termos e números.
  const fatos: { pos: number; fato: () => void }[] = []
  for (const m of textoNovo.matchAll(NUMERO)) {
    const n = normalizarNumero(m[0])
    if (!numerosCv.has(n)) fatos.push({ pos: m.index ?? 0, fato: () => registrar({ tipo: 'numero', valor: m[0] }, `n:${n}`) })
  }
  let cursor = 0
  for (const termo of termosDe(textoNovo)) {
    const pos = textoNovo.indexOf(termo, cursor)
    cursor = pos + termo.length
    if (!termoExiste(termo, palavrasCv)) {
      fatos.push({ pos, fato: () => registrar({ tipo: 'termo', valor: termo }, `t:${normalizar(termo)}`) })
    }
  }
  fatos.sort((a, b) => a.pos - b.pos).forEach((f) => f.fato())

  return { aprovada: faltando.length === 0, faltando }
}
