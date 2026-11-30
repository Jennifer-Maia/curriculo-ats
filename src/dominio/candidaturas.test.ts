import { describe, expect, it } from 'vitest'
import { contarPorStatus, filtrarPorStatus, ROTULO_STATUS, STATUS_CANDIDATURA, type Candidatura } from './candidaturas'

const c = (id: string, status: Candidatura['status']): Candidatura => ({
  id,
  idVaga: `v-${id}`,
  idVersao: null,
  cargo: 'Cargo',
  empresa: 'Empresa',
  data: '2026-11-30',
  status,
  nota: null,
})

describe('candidaturas', () => {
  it('tem os 7 status da spec, na ordem do funil', () => {
    expect(STATUS_CANDIDATURA.map((s) => ROTULO_STATUS[s])).toEqual([
      'Salva',
      'Candidatei',
      'Em processo',
      'Entrevista',
      'Oferta',
      'Recusada',
      'Desisti',
    ])
  })

  it('filtra por status; "todas" devolve tudo', () => {
    const lista = [c('1', 'candidatei'), c('2', 'entrevista'), c('3', 'candidatei')]
    expect(filtrarPorStatus(lista, 'candidatei').map((x) => x.id)).toEqual(['1', '3'])
    expect(filtrarPorStatus(lista, 'todas')).toHaveLength(3)
  })

  it('conta por status só os que existem', () => {
    const lista = [c('1', 'candidatei'), c('2', 'entrevista'), c('3', 'candidatei')]
    expect(contarPorStatus(lista)).toEqual([
      { status: 'candidatei', total: 2 },
      { status: 'entrevista', total: 1 },
    ])
  })
})
