import { describe, expect, it } from 'vitest'
import { conferirLigacoes, requisitosDaVaga, type LigacaoIA } from './requisitos'
import type { Cv } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados com 5 anos de experiência em BI.',
  experiencias: [
    {
      cargo: 'Analista de Dados',
      empresa: 'Empresa X',
      inicio: '2021-03',
      fim: null,
      bullets: ['Criei 12 painéis em Power BI para a diretoria', 'Automatizei cargas com Python'],
    },
  ],
  formacao: [],
  habilidades: ['SQL', 'Power BI'],
}

const requisitos = requisitosDaVaga({ obrigatorios: ['Power BI', 'Spark'], desejaveis: ['Python'] })

describe('requisitosDaVaga', () => {
  it('numera obrigatórios e desejáveis', () => {
    expect(requisitos).toEqual([
      { indice: 0, texto: 'Power BI', obrigatorio: true },
      { indice: 1, texto: 'Spark', obrigatorio: true },
      { indice: 2, texto: 'Python', obrigatorio: false },
    ])
  })
})

describe('conferirLigacoes', () => {
  it('mantém trecho que existe no CV (ignora maiúsculas, acentos e espaços)', () => {
    const ia: LigacaoIA[] = [
      { indice: 0, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'criei 12 painéis em  power bi' }] },
    ]
    const [primeiro] = conferirLigacoes(requisitos, ia, cv)
    expect(primeiro).toEqual({
      requisito: 'Power BI',
      obrigatorio: true,
      status: 'comprovado',
      trechos: [{ secao: 'experiencia', trecho: 'criei 12 painéis em  power bi' }],
    })
  })

  it('descarta trecho inventado; sem trecho real, o requisito vira "falta"', () => {
    const ia: LigacaoIA[] = [
      { indice: 1, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Processei dados com Spark' }] },
    ]
    expect(conferirLigacoes(requisitos, ia, cv)[1]).toEqual({
      requisito: 'Spark',
      obrigatorio: true,
      status: 'falta',
      trechos: [],
    })
  })

  it('todo requisito da vaga aparece, mesmo se a IA esquecer algum', () => {
    const resultado = conferirLigacoes(requisitos, [], cv)
    expect(resultado.map((r) => [r.requisito, r.status])).toEqual([
      ['Power BI', 'falta'],
      ['Spark', 'falta'],
      ['Python', 'falta'],
    ])
  })

  it('mantém "parcial" quando há trecho real', () => {
    const ia: LigacaoIA[] = [
      { indice: 2, status: 'parcial', trechos: [{ secao: 'experiencia', trecho: 'Automatizei cargas com Python' }] },
    ]
    expect(conferirLigacoes(requisitos, ia, cv)[2].status).toBe('parcial')
  })

  it('ignora índice que não existe na vaga', () => {
    const ia: LigacaoIA[] = [{ indice: 99, status: 'comprovado', trechos: [{ secao: 'resumo', trecho: 'BI' }] }]
    expect(conferirLigacoes(requisitos, ia, cv)).toHaveLength(3)
  })

  it('trecho muito curto não vale como prova', () => {
    const ia: LigacaoIA[] = [{ indice: 0, status: 'comprovado', trechos: [{ secao: 'resumo', trecho: 'em' }] }]
    expect(conferirLigacoes(requisitos, ia, cv)[0].status).toBe('falta')
  })
})
