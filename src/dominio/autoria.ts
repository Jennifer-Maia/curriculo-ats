/**
 * Autoria honesta (spec 0019): "Ajudei a estruturar a área" não pode virar "Estruturei a área".
 * Código determinístico, sem IA: compara cada trecho novo com a conquista do CV base de que ele fala.
 */
import { normalizar } from './texto'
import type { Cv } from './tipos'

/** Jeitos de dizer que o trabalho foi com outras pessoas (texto já normalizado). */
const EM_EQUIPE =
  /\b(ajud(ei|o|ando)|particip(ei|o|ando|acao)|apoi(ei|ando)|colabor(ei|o|ando|acao)|contribu(i|o|indo|icao)|auxili(ei|o|ando)|fiz parte|em (conjunto|parceria|equipe|time)|junto (com|a|ao)|ao lado d[aeo]s?|com [ao]s? (time|equipe|area)s?)\b|^\S+i, com /

export const ehEmEquipe = (texto: string) => EM_EQUIPE.test(normalizar(texto).trim())

const PREFIXO = 'autoria só sua em '
export const ehAutoria = (fato: string) => fato.startsWith(PREFIXO)

const NAO_VERBOS = new Set(['api', 'kpi', 'aqui', 'gemini', 'genai'])
const ehVerboEu = (p: string) => /^[a-z]{3,}i$/.test(p) && !NAO_VERBOS.has(p)
const VAZIAS = new Set(['para', 'como', 'cerca', 'mais', 'menos', 'entre', 'pela', 'pelo', 'onde', 'tambem', 'responsavel'])

const palavras = (t: string) => normalizar(t).match(/[a-z\d]+/g) ?? []

/** Palavras que dizem do que o trecho fala (sem o verbo e sem plural). */
const assunto = (t: string) =>
  new Set(
    palavras(t)
      .filter((p) => (p.length >= 4 || /^\d{2,}$/.test(p)) && !ehVerboEu(p) && !VAZIAS.has(p))
      .map((p) => p.replace(/s$/, '')),
  )

const emComum = (a: Set<string>, b: Set<string>) => [...a].filter((p) => b.has(p)).length

/** "Estruturei a área, modelei 157 tabelas e reduzi…" → um trecho por ação. */
const trechos = (t: string) =>
  t
    .split(/[;\n]|\.(?!\d)|,(?!\d)|\s+e\s+(?=\p{L}{2,}i(?!\p{L}))/u)
    .map((x) => x.trim())
    .filter(Boolean)

const afirmaAutoria = (t: string) => palavras(t).some(ehVerboEu) || /\bresponsavel (por|pel[ao])/.test(normalizar(t))

const MINIMO_EM_COMUM = 2
const MESMO_ASSUNTO = 0.6

const citar = (t: string) => `${PREFIXO}“${t.length > 90 ? `${t.slice(0, 87).trimEnd()}…` : t}”`

/**
 * Trechos do texto novo que assumem sozinhos algo que o CV base conta como trabalho em equipe.
 * @param antes o texto que está sendo trocado. O resumo atual não serve de prova: vale o que está nas experiências.
 */
export function autoriaExagerada(cv: Cv, antes: string, depois: string): string[] {
  if (ehEmEquipe(antes) && !ehEmEquipe(depois)) return [citar(depois.trim())]

  const conquistas = [...cv.experiencias, ...(cv.projetos ?? [])]
    .flatMap((x) => x.bullets)
    .map((b) => ({ equipe: ehEmEquipe(b), assunto: assunto(b) }))
  const melhor = (a: Set<string>, equipe: boolean) =>
    Math.max(0, ...conquistas.filter((c) => c.equipe === equipe).map((c) => emComum(a, c.assunto)))

  return trechos(depois)
    .filter((t) => {
      if (!afirmaAutoria(t) || ehEmEquipe(t)) return false
      const a = assunto(t)
      const naEquipe = melhor(a, true)
      return naEquipe >= MINIMO_EM_COMUM && naEquipe / a.size >= MESMO_ASSUNTO && naEquipe > melhor(a, false)
    })
    .map(citar)
}

/** Dois avisos de autoria falam da mesma coisa? (o texto muda um pouco a cada reescrita) */
export function mesmaAutoria(a: string, b: string): boolean {
  if (a === b) return true
  const [x, y] = [a, b].map((t) => assunto(t.slice(PREFIXO.length)))
  return x.size > 0 && emComum(x, y) / x.size >= MESMO_ASSUNTO
}
