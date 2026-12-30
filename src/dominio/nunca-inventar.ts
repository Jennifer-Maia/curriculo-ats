import { normalizar, PALAVRA, semPontuacaoFinal } from './texto'

/**
 * Checagem "nunca inventar" (spec 0001): todo fato de um texto sugerido precisa existir no CV base.
 * Código determinístico, sem IA. Fatos checados:
 * - números (quantidades, porcentagens, anos), ignorando separador de milhar;
 * - termos próprios (ferramentas, empresas, cargos): palavras com maiúscula no meio da frase, ou com
 *   cara técnica em qualquer posição (ponto, número, #, +, maiúscula interna).
 * - palavras de nível ("especialista", "avançado", "sólida experiência", spec 0012): o exagero mais
 *   comum; só valem se o CV base usar a mesma palavra.
 * Comparação ignora maiúsculas, acentos e plural simples ("KPIs" = "KPI").
 */
export type FatoFaltando = { tipo: 'numero' | 'termo' | 'nivel'; valor: string }

const NIVEL_EXATO = new Set(['especialista', 'expert', 'senior', 'dominio', 'referencia', 'autoridade', 'master'])
const NIVEL_ADJETIVO = /^(avancad|profund|solid|vast)(o|a|os|as)$/

/** Raiz da palavra de nível ("avançadas" → "avancad"), ou null se não for palavra de nível. */
function raizDeNivel(palavra: string): string | null {
  const p = normalizar(semPontuacaoFinal(palavra))
  const singular = p.endsWith('s') && NIVEL_EXATO.has(p.slice(0, -1)) ? p.slice(0, -1) : p
  if (NIVEL_EXATO.has(singular)) return singular
  return p.match(NIVEL_ADJETIVO)?.[1] ?? null
}

/** É uma palavra de nível (para tratar a confirmação dela com mais rigor)? */
export const ehPalavraDeNivel = (palavra: string) => raizDeNivel(palavra) !== null
export type ResultadoChecagem = { aprovada: boolean; faltando: FatoFaltando[] }

const NUMERO = /\d+(?:[.,]\d+)*/g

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

function temCaraTecnica(palavra: string): boolean {
  return /[\d.#+_]/.test(palavra) || /\p{Lu}/u.test(palavra.slice(1))
}

/** Termos próprios do texto, na ordem em que aparecem. */
export function termosDe(texto: string): string[] {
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

/** Números do texto antigo que sumiram no novo (resultado medido não pode se perder sem aviso). */
export const numerosPerdidos = (antes: string, depois: string): string[] =>
  checarSugestao(depois, antes)
    .faltando.filter((f) => f.tipo === 'numero')
    .map((f) => f.valor)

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
  const niveisCv = new Set([...cvBase.matchAll(PALAVRA)].map((m) => raizDeNivel(m[0])).filter((r) => r !== null))
  for (const m of textoNovo.matchAll(PALAVRA)) {
    const raiz = raizDeNivel(m[0])
    const valor = semPontuacaoFinal(m[0])
    if (raiz && !niveisCv.has(raiz))
      fatos.push({ pos: m.index ?? 0, fato: () => registrar({ tipo: 'nivel', valor }, `t:${normalizar(valor)}`) })
  }
  fatos.sort((a, b) => a.pos - b.pos).forEach((f) => f.fato())

  return { aprovada: faltando.length === 0, faltando }
}
