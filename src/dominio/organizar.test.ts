import { describe, expect, it } from 'vitest'
import type { Candidatura, StatusCandidatura } from './candidaturas'
import { foiEnviada, grupoDaVaga, organizarVagas } from './organizar'

const cand = (idVaga: string, status: StatusCandidatura): Candidatura => ({
  id: `c-${idVaga}-${status}`, idVaga, idVersao: null, cargo: '', empresa: '', data: '2026-12-03', status, nota: null,
})

describe('organizar vagas', () => {
  it('cada situação cai na aba certa', () => {
    expect(grupoDaVaga(undefined, false)).toBe('analisar')
    expect(grupoDaVaga(undefined, true)).toBe('decidir')
    expect(grupoDaVaga('salva', false)).toBe('candidatar')
    expect(grupoDaVaga('desisti', true)).toBe('descartadas')
    for (const s of ['candidatei', 'em_processo', 'entrevista', 'oferta', 'recusada'] as const)
      expect(grupoDaVaga(s, true)).toBe('candidatei')
  })

  it('cada vaga aparece uma vez; vale a candidatura mais recente', () => {
    const r = organizarVagas([{ id: 'a' }, { id: 'b' }, { id: 'c' }], [cand('a', 'candidatei'), cand('a', 'desisti')], new Set(['b']))
    expect(r.candidatei).toEqual([{ id: 'a' }])
    expect(r.decidir).toEqual([{ id: 'b' }])
    expect(r.analisar).toEqual([{ id: 'c' }])
    expect(r.descartadas).toEqual([])
  })

  it('salva e desisti não contam como enviada', () => {
    expect(foiEnviada('salva')).toBe(false)
    expect(foiEnviada('desisti')).toBe(false)
    expect(foiEnviada('recusada')).toBe(true)
  })
})
