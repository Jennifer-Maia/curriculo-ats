/**
 * Adaptar o CV a uma vaga (ticket 13). A IA propõe; este código decide o que pode ser mostrado:
 * - o "antes" sempre sai do CV base (nunca da IA);
 * - toda sugestão passa pela checagem "nunca inventar" (ticket 12): número, ferramenta, empresa ou
 *   habilidade que não existe no CV base → estado "bloqueada", com a lista do que faltou;
 * - só aceitas e editadas entram no CV adaptado.
 */
import { textoDoCv } from './nota-regras'
import { checarSugestao } from './nunca-inventar'
import { autoriaExagerada } from './autoria'
import { ferramentasEsquecidas, termosDeOutraExperiencia } from './coerencia'
import { contemTermo, semMarcador, separarLista } from './texto'
import type { AlvoSugestao, Cv, SugestaoIA, SugestaoPlanaIA, Vaga } from './tipos'

export type EstadoSugestao = 'pendente' | 'aceita' | 'editada' | 'recusada' | 'bloqueada'
export type SecaoSugestao = 'resumo' | 'experiencia' | 'habilidades'

export type Sugestao = {
  /** Id no banco (existe depois de salva). */
  id?: string
  alvo: AlvoSugestao
  secao: SecaoSugestao
  antes: string
  depois: string
  motivo: string
  ganho: number
  estado: EstadoSugestao
  /** Fatos que não existem no CV base (quando bloqueada). */
  faltando: string[]
  /** Texto final quando a pessoa edita. */
  editado?: string
}

export const NOME_SECAO: Record<SecaoSugestao, string> = { resumo: 'Resumo', experiencia: 'Experiência', habilidades: 'Habilidades' }

const SECAO: Record<AlvoSugestao['tipo'], SecaoSugestao> = {
  resumo: 'resumo',
  bullet: 'experiencia',
  habilidades: 'habilidades',
}

const itens = separarLista

export function antesDe(cv: Cv, alvo: AlvoSugestao): string | null {
  switch (alvo.tipo) {
    case 'resumo':
      return cv.resumo
    case 'bullet':
      return cv.experiencias[alvo.experiencia]?.bullets[alvo.bullet] ?? null
    case 'habilidades':
      return cv.habilidades.join('\n')
  }
}

/** Lista nova + as habilidades do CV que a IA deixou de fora, no fim. Quem tira habilidade é a pessoa. */
function semPerderHabilidades(antes: string, depois: string): string {
  const novas = itens(depois)
  if (novas.length === 0) return ''
  return [...novas, ...itens(antes).filter((h) => !novas.some((n) => contemTermo(n, h)))].join('\n')
}

/**
 * Sugestões que ainda valem para este CV base. Se a pessoa mudou o CV depois, o índice [exp, bullet] pode
 * apontar para outra empresa: só vale o que ainda bate com o "antes".
 */
export const sugestoesVigentes = <S extends Sugestao>(cv: Cv, sugestoes: S[]): S[] =>
  sugestoes.filter((s) => {
    const atual = antesDe(cv, s.alvo)
    // Só o marcador ("- ") mudou: é o mesmo texto.
    return atual !== null && semMarcador(atual) === semMarcador(s.antes)
  })

export type ContextoAdaptacao = {
  vaga?: Pick<Vaga, 'obrigatorios' | 'desejaveis' | 'palavrasChave'>
  /** O que a pessoa confirmou e o que disse que não tem (spec 0015). */
  confirmados?: string
  negados?: string[]
}

/** Garante na lista as ferramentas que a vaga pede e o CV comprova, mesmo sem a IA lembrar (spec 0020). */
function comFerramentasDaVaga(cv: Cv, brutas: SugestaoIA[], { vaga, negados }: ContextoAdaptacao): SugestaoIA[] {
  if (!vaga) return brutas
  const daLista = brutas.find((s) => s.alvo.tipo === 'habilidades')
  const lista = semPerderHabilidades(cv.habilidades.join('\n'), daLista?.depois.trim() || cv.habilidades.join('\n'))
  const novas = ferramentasEsquecidas(cv, itens(lista), vaga, negados)
  if (novas.length === 0) return brutas
  const aviso = `A vaga pede e seu CV comprova: ${novas.join(', ')}.`
  const nova: SugestaoIA = {
    alvo: { tipo: 'habilidades' },
    depois: [lista, ...novas].join('\n'),
    motivo: [daLista?.motivo.trim(), aviso].filter(Boolean).join(' '),
    ganho: daLista?.ganho ?? 0,
  }
  return daLista ? brutas.map((s) => (s === daLista ? nova : s)) : [...brutas, nova]
}

/** @param textoOriginal texto importado do CV (também conta como fonte de fatos). */
export function prepararSugestoes(cv: Cv, textoOriginal: string, brutas: SugestaoIA[], contexto: ContextoAdaptacao = {}): Sugestao[] {
  const base = `${textoDoCv(cv)}\n${textoOriginal}`
  const resultado: Sugestao[] = []

  for (const s of comFerramentasDaVaga(cv, brutas, contexto)) {
    const antes = antesDe(cv, s.alvo)
    if (antes === null) continue
    const depois = s.alvo.tipo === 'habilidades' ? semPerderHabilidades(antes, s.depois) : semMarcador(s.depois).trim()
    if (!depois || depois === semMarcador(antes).trim()) continue

    const faltando =
      s.alvo.tipo === 'habilidades'
        ? itens(depois).filter((h) => !contemTermo(base, h))
        : [
            ...checarSugestao(base, depois).faltando.map((f) => f.valor),
            ...(s.alvo.tipo === 'bullet' ? termosDeOutraExperiencia(cv, s.alvo.experiencia, depois, contexto.confirmados) : []),
            ...autoriaExagerada(cv, antes, depois),
          ]

    resultado.push({
      alvo: s.alvo,
      secao: SECAO[s.alvo.tipo],
      antes,
      depois,
      motivo: s.motivo,
      ganho: Math.max(0, Math.round(s.ganho)),
      estado: faltando.length > 0 ? 'bloqueada' : 'pendente',
      faltando,
    })
  }
  return resultado
}

/** Texto que vale para a sugestão (editado tem prioridade). */
export const textoFinal = (s: Sugestao) => (s.estado === 'editada' && s.editado !== undefined ? s.editado : s.depois)

/** CV adaptado: o base com as sugestões aceitas/editadas aplicadas (não altera o original). */
export function aplicarSugestoes(cv: Cv, sugestoes: Sugestao[]): Cv {
  const novo: Cv = structuredClone(cv)
  for (const s of sugestoes) {
    if (s.estado !== 'aceita' && s.estado !== 'editada') continue
    const texto = textoFinal(s)
    switch (s.alvo.tipo) {
      case 'resumo':
        novo.resumo = texto
        break
      case 'bullet':
        novo.experiencias[s.alvo.experiencia].bullets[s.alvo.bullet] = texto
        break
      case 'habilidades':
        novo.habilidades = itens(texto)
        break
    }
  }
  return novo
}

/** O CV que vai para a vaga: sugestões que ainda valem, sem os projetos que a pessoa tirou. */
export function montarAdaptado(cv: Cv, sugestoes: Sugestao[], ocultos: string[]): Cv {
  const novo = aplicarSugestoes(cv, sugestoesVigentes(cv, sugestoes))
  if (!ocultos.length) return novo
  return { ...novo, projetos: (novo.projetos ?? []).filter((p) => !ocultos.includes(p.nome)), projetosOcultos: ocultos }
}

const RESOLVIDA: EstadoSugestao[] = ['aceita', 'editada', 'recusada']
const ORDEM: SecaoSugestao[] = ['resumo', 'experiencia', 'habilidades']

/** "Experiência: 2 de 4 resolvidas", na ordem do CV. Bloqueada conta como não resolvida. */
export function progressoPorSecao(sugestoes: Sugestao[]) {
  return ORDEM.map((secao) => {
    const daSecao = sugestoes.filter((s) => s.secao === secao)
    return { secao, resolvidas: daSecao.filter((s) => RESOLVIDA.includes(s.estado)).length, total: daSecao.length }
  }).filter((p) => p.total > 0)
}

/** Converte o formato plano da IA para o formato com alvo. */
export function daIA(p: SugestaoPlanaIA): SugestaoIA {
  const alvo: AlvoSugestao =
    p.tipo === 'bullet' ? { tipo: 'bullet', experiencia: p.experiencia, bullet: p.bullet } : { tipo: p.tipo }
  return { alvo, depois: p.depois, motivo: p.motivo, ganho: p.ganho }
}
