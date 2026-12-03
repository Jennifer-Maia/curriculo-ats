/** Organizar as vagas em abas (spec 0006). Cada vaga fica em uma só. */
import type { Candidatura, StatusCandidatura } from './candidaturas'

export const GRUPOS = ['analisar', 'decidir', 'candidatar', 'candidatei', 'descartadas'] as const
export type Grupo = (typeof GRUPOS)[number]

export const ROTULO_GRUPO: Record<Grupo, string> = {
  analisar: 'Analisar',
  decidir: 'Decidir',
  candidatar: 'Para candidatar',
  candidatei: 'Candidatei',
  descartadas: 'Descartadas',
}

/** Já enviada (não é só intenção nem descartada). */
export const foiEnviada = (status: StatusCandidatura) => status !== 'salva' && status !== 'desisti'

export function grupoDaVaga(status: StatusCandidatura | undefined, analisada: boolean): Grupo {
  if (status === 'salva') return 'candidatar'
  if (status === 'desisti') return 'descartadas'
  if (status) return 'candidatei'
  return analisada ? 'decidir' : 'analisar'
}

/** @param candidaturas mais recentes primeiro: vale a primeira de cada vaga. */
export function organizarVagas<V extends { id: string }>(vagas: V[], candidaturas: Candidatura[], analisadas: Set<string>) {
  const status = new Map<string, StatusCandidatura>()
  for (const c of candidaturas) if (!status.has(c.idVaga)) status.set(c.idVaga, c.status)
  const r: Record<Grupo, V[]> = { analisar: [], decidir: [], candidatar: [], candidatei: [], descartadas: [] }
  for (const v of vagas) r[grupoDaVaga(status.get(v.id), analisadas.has(v.id))].push(v)
  return r
}
