/** Utilidades de texto compartilhadas pelas regras do domínio. */

/** Minúsculas e sem acentos: "Governança" → "governanca". */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** "30 minutos ; os" → "30 minutos; os". O PDF quebra o texto em negrito e deixa espaço antes da pontuação. */
export const colarPontuacao = (t: string) => t.replace(/(\S)[ \t]+([,;:.])(?=\s|$)/g, '$1$2')

/** "- Preparo aulas" → "Preparo aulas". Marcador colado do Word/PDF, que viraria "• -" no currículo. */
export const semMarcador = (t: string) => t.replace(/^(?:\s*[-–—•·*▪●◦‣](?=\s))+\s*/, '')

/** "SQL, Python (pandas, numpy)" → ["SQL", "Python (pandas, numpy)"]: vírgula ou linha separa; parênteses não. */
export const separarLista = (t: string) =>
  t
    .split(/\n|[,;•](?=\s)(?![^(\n]*\))/)
    .map((x) => semMarcador(x).trim())
    .filter(Boolean)

/** Remove pontuação solta do fim de uma palavra: "Databricks." → "Databricks". */
export function semPontuacaoFinal(palavra: string): string {
  return palavra.replace(/[.\-_]+$/, '')
}

/** Palavra (letras/dígitos, aceitando . + # _ - no meio, como em "Node.js" e "C#"). */
export const PALAVRA = /[\p{L}\d][\p{L}\d.+#_-]*/gu

/**
 * O texto contém o termo como palavra(s) inteira(s)? Ignora maiúsculas, acentos e plural simples.
 * "Power BI" casa com "dashboards em power bi"; "KPIs" casa com "KPI".
 */
export function contemTermo(texto: string, termo: string): boolean {
  const palavrasTexto = [...normalizar(texto).matchAll(PALAVRA)].map((m) => semPontuacaoFinal(m[0]))
  const palavrasTermo = [...normalizar(termo).matchAll(PALAVRA)].map((m) => semPontuacaoFinal(m[0]))
  if (palavrasTermo.length === 0) return false
  const igual = (a: string, b: string) => a === b || a === `${b}s` || `${a}s` === b
  for (let i = 0; i + palavrasTermo.length <= palavrasTexto.length; i++) {
    if (palavrasTermo.every((p, j) => igual(palavrasTexto[i + j], p))) return true
  }
  return false
}
