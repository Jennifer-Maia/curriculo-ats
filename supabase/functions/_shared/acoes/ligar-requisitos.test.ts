import { describe, expect, expectTypeOf, it } from 'vitest'
import type { LigacaoIA } from '../../../../src/dominio/tipos.ts'
import { ligarRequisitos } from './ligar-requisitos.ts'
import { ACOES } from '../registro.ts'

const cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados.',
  experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Painéis em Power BI'] }],
  formacao: [],
  habilidades: ['SQL'],
}
const requisitos = [{ indice: 0, texto: 'Power BI', obrigatorio: true }]

describe('ação ligar-requisitos', () => {
  it('está registrada', () => {
    expect(ACOES['ligar-requisitos']).toBe(ligarRequisitos)
  })

  it('entrada: CV + requisitos numerados', () => {
    expect(ligarRequisitos.entrada.safeParse({ cv, requisitos }).success).toBe(true)
    expect(ligarRequisitos.entrada.safeParse({ cv, requisitos: [] }).success).toBe(false)
  })

  it('saída: ligações no formato que o app confere', () => {
    expectTypeOf<ReturnType<typeof ligarRequisitos.saida.parse>['ligacoes'][number]>().toExtend<LigacaoIA>()
    const ok = { ligacoes: [{ indice: 0, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Painéis em Power BI' }] }] }
    expect(ligarRequisitos.saida.parse(ok)).toEqual(ok)
  })

  it('pedido leva CV e requisitos e manda copiar trechos literais', () => {
    const p = ligarRequisitos.montar({ cv, requisitos })
    expect(p.mensagem).toContain('Painéis em Power BI')
    expect(p.mensagem).toContain('Power BI')
    expect(p.sistema).toMatch(/copie/i)
  })
})
