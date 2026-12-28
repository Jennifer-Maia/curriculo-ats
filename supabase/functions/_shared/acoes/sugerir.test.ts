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
    const p = sugerir.montar(sugerir.entrada.parse(entrada))
    expect(p.mensagem).toContain('[exp 0, bullet 0] Cargas com Python')
    expect(p.mensagem).toContain('dbt')
    expect(p.sistema).toMatch(/nunca/i)
    expect(p.sistema).toMatch(/especialista/i) // nível honesto (spec 0012)
    expect(p.sistema).toMatch(/trabalho em equipe\s+continua em equipe/i) // autoria (spec 0019)
  })

  it('fatos confirmados pela pessoa (spec 0015): opcionais, e entram no pedido', () => {
    expect(sugerir.entrada.safeParse(entrada).success).toBe(true)
    const comFatos = { ...entrada, fatos: [{ assunto: 'Airflow', nivel: 'pouco' as const, resposta: 'curso online', experiencia: -1 }] }
    expect(sugerir.entrada.safeParse(comFatos).success).toBe(true)
    const p = sugerir.montar(sugerir.entrada.parse(comFatos))
    expect(p.mensagem).toContain('Airflow (sei um pouco): curso online')
    expect(p.sistema).toMatch(/fatos confirmados/i)
  })
})
