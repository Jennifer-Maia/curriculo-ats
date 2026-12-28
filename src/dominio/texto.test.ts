import { describe, expect, it } from 'vitest'
import { contemTermo, normalizar } from './texto'
import { colarPontuacao } from './texto'

describe('normalizar', () => {
  it('tira acentos e maiúsculas', () => {
    expect(normalizar('Governança ÁGIL')).toBe('governanca agil')
  })
})

describe('contemTermo', () => {
  it.each([
    ['Dashboards em Power BI.', 'power bi', true],
    ['Defini KPIs.', 'KPI', true],
    ['Experiência com Node.js e C#', 'node.js', true],
    ['Experiência com Node.js e C#', 'C#', true],
    ['Usei Javascript', 'Java', false], // não casa pedaço de palavra
    ['Power Apps e BI', 'Power BI', false], // termo composto precisa estar junto
    ['qualquer coisa', '', false],
  ])('"%s" contém "%s"? %s', (texto, termo, esperado) => {
    expect(contemTermo(texto, termo)).toBe(esperado)
  })
})

it('colarPontuacao: tira o espaço antes da pontuação, sem mexer em .NET nem em números', () => {
  expect(colarPontuacao('30 minutos ; de C para A ou B .')).toBe('30 minutos; de C para A ou B.')
  expect(colarPontuacao('Uso .NET e 1,5 h -> ok')).toBe('Uso .NET e 1,5 h -> ok')
})
