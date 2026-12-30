import { describe, expect, it } from 'vitest'
import { avisosDaSugestao, explicacaoNova, ferramentasEsquecidas, fraquezasDoResumo, termosDeOutraExperiencia } from './coerencia'
import type { Cv } from './tipos'

const exp = (cargo: string, bullets: string[]) => ({ cargo, empresa: 'X', inicio: '2022-01', fim: null, bullets })
const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados.',
  experiencias: [
    exp('Analista de Suporte', ['Otimizei procedures e views em SQL Server', 'Automatizei 12 rotinas, com BI e Engenharia']),
    exp('Estagiária', ['Investiguei dados em SQL Server e Oracle']),
  ],
  formacao: [],
  habilidades: ['SQL Server', 'ETL/ELT'],
}
const vaga = {
  obrigatorios: ['Superior em Tecnologia, Engenharia ou correlatas', 'Conhecimento básico em SQL'],
  desejaveis: ['Oracle: PL/SQL e ODI', 'Docker, Git e CI/CD'],
  palavrasChave: [],
}

describe('ferramentasEsquecidas', () => {
  it('traz só o que a vaga pede, o CV comprova e a lista não tem', () => {
    expect(ferramentasEsquecidas(cv, cv.habilidades, vaga)).toEqual(['Oracle'])
    expect(ferramentasEsquecidas(cv, ['Oracle', 'SQL Server'], vaga)).toEqual([])
  })
  it('respeita o "não tenho"', () => {
    expect(ferramentasEsquecidas(cv, cv.habilidades, vaga, ['Oracle'])).toEqual([])
  })
})

describe('termosDeOutraExperiencia', () => {
  const novo = 'Otimizei procedures e views em SQL Server e Oracle'
  it('ferramenta de outro emprego é apontada; a do próprio e a da lista de habilidades não', () => {
    expect(termosDeOutraExperiencia(cv, 0, novo)).toEqual(['Oracle'])
    expect(termosDeOutraExperiencia(cv, 1, 'Investiguei dados em Oracle')).toEqual([])
    expect(termosDeOutraExperiencia(cv, 0, 'Otimizei views de ETL')).toEqual([])
  })
  it('confirmado pela pessoa vale', () => {
    expect(termosDeOutraExperiencia(cv, 0, novo, 'Oracle: usei no suporte')).toEqual([])
  })
})

describe('fraquezasDoResumo', () => {
  it('aponta texto que diminui, curto e sem resultado', () => {
    expect(fraquezasDoResumo(cv, 'Profissional em transição para Engenharia de Dados.')).toHaveLength(3)
  })
  it('resumo concreto passa', () => {
    const bom =
      'Profissional de dados com experiência em SQL Server e Oracle na sustentação de bancos de dados e na integração entre ' +
      'sistemas. No suporte, otimizei procedures e views e participei da automação de 12 rotinas com BI e Engenharia. ' +
      'Também atuei na investigação de dados em sistemas corporativos.'
    expect(fraquezasDoResumo(cv, bom)).toEqual([])
  })
})

describe('explicacaoNova', () => {
  it('mostra o "como" que não estava no original', () => {
    const antes = 'Reduzi a atualização de 2h para 30 minutos'
    expect(explicacaoNova(antes, `${antes} através da otimização de processos e padronização de queries, com ganho.`)).toBe(
      'através da otimização de processos e padronização de queries',
    )
    expect(explicacaoNova(antes, antes)).toBeNull()
  })
  it('não reclama se o original já dizia', () => {
    expect(explicacaoNova('Reduzi o tempo com padronização de queries', 'Reduzi o tempo por meio da padronização de queries')).toBeNull()
  })
})

it('avisosDaSugestao: resumo usa as fraquezas; experiência usa a explicação nova', () => {
  expect(avisosDaSugestao(cv, { tipo: 'resumo' }, cv.resumo, 'Em transição de carreira.').length).toBeGreaterThan(0)
  expect(avisosDaSugestao(cv, { tipo: 'bullet', experiencia: 0, bullet: 0 }, 'Reduzi o tempo', 'Reduzi o tempo por meio de cache')[0]).toContain('por meio de cache')
  expect(avisosDaSugestao(cv, { tipo: 'habilidades' }, 'a', 'b')).toEqual([])
})
