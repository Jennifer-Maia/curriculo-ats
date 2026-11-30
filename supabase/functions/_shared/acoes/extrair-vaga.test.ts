import { describe, expect, expectTypeOf, it } from 'vitest'
import type { VagaExtraida } from '../../../../src/dominio/tipos.ts'
import { extrairVaga } from './extrair-vaga.ts'
import { ACOES } from '../registro.ts'

const vaga = {
  cargo: 'Analista de Dados Pleno',
  empresa: 'Empresa X',
  modelo: 'hibrido',
  obrigatorios: ['SQL avançado', 'Power BI'],
  desejaveis: ['Python'],
  palavrasChave: ['SQL', 'Power BI', 'ETL'],
  valores: ['Diversidade'],
}

describe('ação extrair-vaga', () => {
  it('está registrada na função', () => {
    expect(ACOES['extrair-vaga']).toBe(extrairVaga)
  })

  it('a saída tem o formato de VagaExtraida do app', () => {
    expectTypeOf<ReturnType<typeof extrairVaga.saida.parse>>().toExtend<VagaExtraida>()
    expect(extrairVaga.saida.parse(vaga)).toEqual(vaga)
  })

  it('modelo de trabalho só aceita remoto/hibrido/presencial ou null', () => {
    expect(extrairVaga.saida.safeParse({ ...vaga, modelo: null }).success).toBe(true)
    expect(extrairVaga.saida.safeParse({ ...vaga, modelo: 'home office' }).success).toBe(false)
  })

  it('entrada: texto da vaga com tamanho razoável', () => {
    expect(extrairVaga.entrada.safeParse({ texto: 'a'.repeat(80) }).success).toBe(true)
    expect(extrairVaga.entrada.safeParse({ texto: 'curto' }).success).toBe(false)
  })

  it('pedido leva o texto, regra de não inventar e esforço baixo', () => {
    const p = extrairVaga.montar({ texto: 'VAGA DE DADOS '.repeat(10) })
    expect(p.mensagem).toContain('VAGA DE DADOS')
    expect(p.sistema).toMatch(/não invente/i)
    expect(p.esforco).toBe('baixo')
  })
})
