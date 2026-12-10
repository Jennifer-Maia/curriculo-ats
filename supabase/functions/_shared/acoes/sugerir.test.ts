import { describe, expect, expectTypeOf, it } from 'vitest'
import type { SugestaoPlanaIA } from '../../../../src/dominio/tipos.ts'
import { sugerir } from './sugerir.ts'
import { ACOES } from '../registro.ts'

const cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados.',
  experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Cargas com Python'] }],
  formacao: [],
  habilidades: ['SQL'],
}
const entrada = {
  cv,
  vaga: { cargo: 'Engenheiro de Dados', obrigatorios: ['Python'], desejaveis: [], palavrasChave: ['pipelines'] },
  comprovados: [{ requisito: 'Python', trechos: ['Cargas com Python'] }],
  faltas: ['dbt'],
}

describe('ação sugerir', () => {
  it('está registrada', () => {
    expect(ACOES['sugerir']).toBe(sugerir)
  })

  it('entrada: CV, vaga, requisitos comprovados e faltas', () => {
    expect(sugerir.entrada.safeParse(entrada).success).toBe(true)
  })

  it('saída plana que o app converte', () => {
    expectTypeOf<ReturnType<typeof sugerir.saida.parse>['sugestoes'][number]>().toExtend<SugestaoPlanaIA>()
    const ok = { sugestoes: [{ tipo: 'bullet', experiencia: 0, bullet: 0, depois: 'Pipelines de carga com Python', motivo: 'termo da vaga', ganho: 3 }] }
    expect(sugerir.saida.parse(ok)).toEqual(ok)
  })

  it('pedido numera bullets, lista as faltas e proíbe inventar', () => {
    const p = sugerir.montar(entrada)
    expect(p.mensagem).toContain('[exp 0, bullet 0] Cargas com Python')
    expect(p.mensagem).toContain('dbt')
    expect(p.sistema).toMatch(/nunca/i)
    expect(p.sistema).toMatch(/especialista/i) // nível honesto (spec 0012)
  })
})
