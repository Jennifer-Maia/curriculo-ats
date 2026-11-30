/** Candidaturas (ticket 15): status da spec, na ordem do funil. */

export const STATUS_CANDIDATURA = [
  'salva',
  'candidatei',
  'em_processo',
  'entrevista',
  'oferta',
  'recusada',
  'desisti',
] as const

export type StatusCandidatura = (typeof STATUS_CANDIDATURA)[number]

export const ROTULO_STATUS: Record<StatusCandidatura, string> = {
  salva: 'Salva',
  candidatei: 'Candidatei',
  em_processo: 'Em processo',
  entrevista: 'Entrevista',
  oferta: 'Oferta',
  recusada: 'Recusada',
  desisti: 'Desisti',
}

export type Candidatura = {
  id: string
  idVaga: string
  /** Versão do CV usada (null se candidatou com o CV base). */
  idVersao: string | null
  cargo: string
  empresa: string
  /** AAAA-MM-DD */
  data: string
  status: StatusCandidatura
  /** Nota ATS da versão usada, quando houver. */
  nota: number | null
}

/** "2026-11-30" → "30/11/2026" (sem fuso: a data já é do dia). */
export const dataBR = (iso: string) => iso.split('-').reverse().join('/')

export type FiltroStatus = StatusCandidatura | 'todas'

export const filtrarPorStatus = (lista: Candidatura[], filtro: FiltroStatus) =>
  filtro === 'todas' ? lista : lista.filter((c) => c.status === filtro)

/** Quantas há em cada status (só os que têm alguma), na ordem do funil. */
export const contarPorStatus = (lista: Candidatura[]) =>
  STATUS_CANDIDATURA.map((status) => ({ status, total: lista.filter((c) => c.status === status).length })).filter(
    (x) => x.total > 0,
  )
