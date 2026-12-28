/**
 * Melhorar o CV base sem vaga (spec 0002). Reaproveita o modelo de sugestão do Adaptar
 * (antes/depois, estados, aplicar, progresso) e acrescenta a pergunta/resposta.
 * Fonte de fatos = CV base + texto importado + respostas que a pessoa deu.
 */
import { antesDe, daIA, type Sugestao } from './adaptar'
import { textoDoCv } from './nota-regras'
import { checarSugestao } from './nunca-inventar'
import { autoriaExagerada } from './autoria'
import { contemTermo } from './texto'
import type { AlvoSugestao, Cv, MelhoriaPlanaIA } from './tipos'

export type Melhoria = Sugestao & {
  /** Pergunta para a pessoa quando faltaria um dado ("" se não precisa). */
  pergunta: string
  /** O que a pessoa respondeu (vira fato aceito). */
  resposta?: string
}

const SECAO = { resumo: 'resumo', bullet: 'experiencia', habilidades: 'habilidades' } as const
const itens = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
const chave = (a: AlvoSugestao) => (a.tipo === 'bullet' ? `b${a.experiencia}.${a.bullet}` : a.tipo)

/** Texto com todos os fatos que podem aparecer numa reescrita. */
const fonteDeFatos = (cv: Cv, textoOriginal: string, respostas: string[]) =>
  [textoDoCv(cv), textoOriginal, ...respostas].join('\n')

function faltandoEm(cv: Cv, alvo: AlvoSugestao, antes: string, fonte: string, depois: string): string[] {
  return alvo.tipo === 'habilidades'
    ? itens(depois).filter((h) => !contemTermo(fonte, h))
    : [...checarSugestao(fonte, depois).faltando.map((f) => f.valor), ...autoriaExagerada(cv, antes, depois)]
}

const normalizarDepois = (alvo: AlvoSugestao, depois: string) =>
  alvo.tipo === 'habilidades' ? itens(depois).join('\n') : depois.trim()

/** @param respostas respostas já dadas em outros itens (também valem como fato). */
export function prepararMelhorias(cv: Cv, textoOriginal: string, brutas: MelhoriaPlanaIA[], respostas: string[] = []): Melhoria[] {
  const fonte = fonteDeFatos(cv, textoOriginal, respostas)
  const vistos = new Set<string>()
  const r: Melhoria[] = []
  for (const b of brutas) {
    const { alvo } = daIA({ ...b, motivo: b.problema, ganho: 0 })
    const antes = antesDe(cv, alvo)
    if (antes === null || vistos.has(chave(alvo))) continue
    const pergunta = b.pergunta.trim()
    let depois = normalizarDepois(alvo, b.depois)
    const mudou = depois !== '' && depois !== antes.trim()
    if (!mudou && !pergunta) continue
    if (!mudou) depois = antes
    vistos.add(chave(alvo))
    const faltando = mudou ? faltandoEm(cv, alvo, antes, fonte, depois) : []
    r.push({
      alvo,
      secao: SECAO[alvo.tipo],
      antes,
      depois,
      motivo: b.problema.trim(),
      ganho: 0,
      estado: faltando.length ? 'bloqueada' : 'pendente',
      faltando,
      pergunta,
    })
  }
  return r
}

/** Nova versão do item feita com a resposta da pessoa (que passa a valer como fato). */
export function comResposta(
  cv: Cv,
  textoOriginal: string,
  outrasRespostas: string[],
  item: Melhoria,
  resposta: string,
  novoDepois: string,
): Melhoria {
  const fonte = fonteDeFatos(cv, textoOriginal, [...outrasRespostas, resposta])
  const depois = normalizarDepois(item.alvo, novoDepois)
  const faltando = faltandoEm(cv, item.alvo, item.antes, fonte, depois)
  const { editado: _descartado, ...resto } = item
  return { ...resto, depois, resposta, faltando, estado: faltando.length ? 'bloqueada' : 'pendente' }
}

/** Itens que ainda fazem sentido: resolvidos ficam; pendentes só se o "antes" ainda bate com o CV. */
export function itensAtuais(cv: Cv, lista: Melhoria[]): Melhoria[] {
  return lista.filter(
    (m) => m.estado === 'aceita' || m.estado === 'editada' || m.estado === 'recusada' || antesDe(cv, m.alvo) === m.antes,
  )
}
