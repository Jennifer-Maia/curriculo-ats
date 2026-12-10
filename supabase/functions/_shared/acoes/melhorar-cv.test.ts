import { describe, expect, expectTypeOf, it } from 'vitest'
import type { MelhoriaPlanaIA } from '../../../../src/dominio/tipos.ts'
import { melhorarCv, reescreverComResposta } from './melhorar-cv.ts'
import { ACOES } from '../registro.ts'

const cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados.',
  experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Responsável por chamados'] }],
  formacao: [],
  habilidades: ['SQL'],
}

describe('ação melhorar-cv', () => {
  it('está registrada', () => {
    expect(ACOES['melhorar-cv']).toBe(melhorarCv)
    expect(ACOES['reescrever-com-resposta']).toBe(reescreverComResposta)
  })

  it('entrada: CV e achados do diagnóstico', () => {
    expect(melhorarCv.entrada.safeParse({ cv, achados: ['[exp 0, bullet 0] Sem número'] }).success).toBe(true)
  })

  it('saída plana com problema e pergunta', () => {
    expectTypeOf<ReturnType<typeof melhorarCv.saida.parse>['itens'][number]>().toExtend<MelhoriaPlanaIA>()
    const ok = {
      itens: [{ tipo: 'bullet', experiencia: 0, bullet: 0, problema: 'Começo fraco', depois: 'Atendi chamados', pergunta: 'Quantos por semana?' }],
    }
    expect(melhorarCv.saida.parse(ok)).toEqual(ok)
  })

  it('pedido numera bullets, traz os achados, proíbe inventar e manda perguntar', () => {
    const p = melhorarCv.montar({ cv, achados: ['[exp 0, bullet 0] Sem número'] })
    expect(p.mensagem).toContain('[exp 0, bullet 0] Responsável por chamados')
    expect(p.mensagem).toContain('Sem número')
    expect(p.sistema).toMatch(/nunca/i)
    expect(p.sistema).toMatch(/especialista/i) // nível honesto (spec 0012)
    expect(p.sistema).toMatch(/pergunta/i)
  })
})

describe('ação reescrever-com-resposta', () => {
  const entrada = { cv, antes: 'Responsável por chamados', pergunta: 'Quantos por semana?', resposta: 'uns 40', problema: 'Sem número' }

  it('entrada e saída', () => {
    expect(reescreverComResposta.entrada.safeParse(entrada).success).toBe(true)
    expect(reescreverComResposta.saida.parse({ depois: 'Atendi cerca de 40 chamados por semana' })).toEqual({
      depois: 'Atendi cerca de 40 chamados por semana',
    })
  })

  it('pedido traz pergunta e resposta e proíbe ir além delas', () => {
    const p = reescreverComResposta.montar(entrada)
    expect(p.mensagem).toContain('uns 40')
    expect(p.mensagem).toContain('Responsável por chamados')
    expect(p.sistema).toMatch(/nunca/i)
    expect(p.sistema).toMatch(/especialista/i) // nível honesto (spec 0012)
  })
})
