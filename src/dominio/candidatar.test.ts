import { describe, expect, it } from 'vitest'
import { NOTA_PARA_CANDIDATAR, vereditoCandidatura } from './candidatar'

describe('vereditoCandidatura', () => {
  it('a referência é 75', () => {
    expect(NOTA_PARA_CANDIDATAR).toBe(75)
  })

  it.each([
    [92, 'forte'],
    [85, 'forte'],
    [84, 'vale'],
    [75, 'vale'],
    [74, 'talvez'],
    [60, 'talvez'],
    [59, 'baixa'],
    [10, 'baixa'],
  ] as const)('nota %i → %s', (nota, nivel) => {
    expect(vereditoCandidatura(nota, 0, 4).nivel).toBe(nivel)
  })

  it('faltando mais da metade dos obrigatórios, não passa de "talvez" e diz quantos faltam', () => {
    const v = vereditoCandidatura(90, 3, 5)
    expect(v.nivel).toBe('talvez')
    expect(v.texto).toContain('3 de 5 requisitos obrigatórios')
  })

  it('metade exata ou vaga sem obrigatórios não trava', () => {
    expect(vereditoCandidatura(90, 2, 4).nivel).toBe('forte')
    expect(vereditoCandidatura(80, 0, 0).nivel).toBe('vale')
  })

  it('nota baixa continua "baixa" mesmo com obrigatórios faltando', () => {
    expect(vereditoCandidatura(40, 5, 5).nivel).toBe('baixa')
  })

  it('cada veredito tem título e texto', () => {
    for (const nota of [90, 80, 65, 30]) {
      const v = vereditoCandidatura(nota, 0, 1)
      expect(v.titulo.length).toBeGreaterThan(0)
      expect(v.texto.length).toBeGreaterThan(0)
    }
  })
})
