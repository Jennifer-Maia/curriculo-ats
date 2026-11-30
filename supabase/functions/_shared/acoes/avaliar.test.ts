import { describe, expect, expectTypeOf, it } from 'vitest'
import type { AchadoIA } from '../../../../src/dominio/tipos.ts'
import { avaliar } from './avaliar.ts'
import { ACOES } from '../registro.ts'

const cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Engenheira de dados.',
  experiencias: [{ cargo: 'Eng', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Pipelines em PySpark'] }],
  formacao: [],
  habilidades: ['SQL'],
}
const vaga = { cargo: 'Engenheiro de Dados', obrigatorios: ['PySpark'], desejaveis: ['dbt'], palavrasChave: ['SQL'] }

describe('ação avaliar', () => {
  it('está registrada', () => {
    expect(ACOES['avaliar']).toBe(avaliar)
  })

  it('saída: nota 0–100, resumo e achados por seção com trecho', () => {
    expectTypeOf<ReturnType<typeof avaliar.saida.parse>['achados'][number]>().toExtend<AchadoIA>()
    const ok = {
      nota: 72,
      resumo: 'Boa aderência técnica.',
      achados: [{ severidade: 'media', secao: 'resumo', mensagem: 'Resumo genérico', trecho: 'Engenheira de dados.' }],
    }
    expect(avaliar.saida.parse(ok)).toEqual(ok)
    expect(avaliar.saida.safeParse({ ...ok, nota: 140 }).success).toBe(false)
  })

  it('pedido leva CV e vaga, proíbe inventar e não reconta palavra-chave', () => {
    const p = avaliar.montar({ cv, vaga })
    expect(p.mensagem).toContain('Pipelines em PySpark')
    expect(p.mensagem).toContain('Engenheiro de Dados')
    expect(p.sistema).toMatch(/não invente/i)
    expect(p.esforco).toBe('medio')
  })
})
