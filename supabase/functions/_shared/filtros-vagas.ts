/** Regras comuns às fontes de vagas sugeridas (specs 0009 e 0010). Sem IA. */

/** Sem acento e em minúsculas. */
export const sem = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const NIVEL_QUERO = /\b(junior|jr|pleno|pl)\b/
const NIVEL_FORA =
  /\b(senior|sr|especialista|lead|lider|principal|staff|coordenador|coordenadora|gerente|estagio|estagiario|estagiaria|manager|head|director|diretor|diretora)\b/

/** O título não indica só um nível que não queremos ("PL/SR" serve; "Sênior" não). */
export function tituloServe(titulo: string): boolean {
  const t = sem(titulo)
  if (t.includes('banco de talentos')) return false
  return NIVEL_QUERO.test(t) || !NIVEL_FORA.test(t)
}

const DE_DADOS = /\b(dados|data|analytics|bi|etl|elt|databricks|spark|pyspark|lakehouse|big data|dw)\b/

/** O título é de uma vaga da área de dados (para buscas amplas, como a da Joonow). */
export const tituloDeDados = (titulo: string) => DE_DADOS.test(sem(titulo))

/** Link limpo, sem a marca de origem. */
export function limparLink(link: string): string {
  try {
    const u = new URL(link)
    return `${u.origin}${u.pathname}`
  } catch {
    return link
  }
}

const so = (s: string) => sem(s).replace(/[^a-z0-9]+/g, ' ').trim()

const GENERICAS = new Set(
  'grupo group consorcio brasil brazil latam sa s a ltda me eireli tecnologia tecnologias tech consultoria solucoes servicos digital do da de dos das e the inc'.split(
    ' ',
  ),
)

const palavras = (empresa: string) => so(empresa).split(' ').filter((p) => p.length > 1 && !GENERICAS.has(p))

/** Mesma vaga vinda de fontes diferentes: mesmo título e empresa com uma palavra significativa em comum. */
export function mesmaVaga(a: { cargo: string; empresa: string }, b: { cargo: string; empresa: string }): boolean {
  if (!so(a.cargo) || so(a.cargo) !== so(b.cargo)) return false
  const pb = new Set(palavras(b.empresa))
  return palavras(a.empresa).some((p) => pb.has(p))
}
