import { describe, expect, it } from 'vitest'
import { comResposta, itensAtuais, prepararMelhorias, type Melhoria } from './melhorar'
import { aplicarSugestoes, progressoPorSecao } from './adaptar'
import type { Cv, MelhoriaPlanaIA } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'a@b.c', telefone: '1', local: 'SP' },
  resumo: 'Analista de dados.',
  experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Responsável por chamados de suporte', 'Criei painéis em Power BI'] }],
  formacao: [],
  habilidades: ['SQL'],
}

const ia = (p: Partial<MelhoriaPlanaIA>): MelhoriaPlanaIA => ({
  tipo: 'bullet',
  experiencia: 0,
  bullet: 0,
  problema: 'Começo fraco',
  depois: 'Atendi chamados de suporte',
  pergunta: '',
  ...p,
})

describe('prepararMelhorias', () => {
  it('antes sai do CV; problema vira motivo; seção certa', () => {
    const [m] = prepararMelhorias(cv, '', [ia({})])
    expect(m).toMatchObject({
      alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 },
      secao: 'experiencia',
      antes: 'Responsável por chamados de suporte',
      depois: 'Atendi chamados de suporte',
      motivo: 'Começo fraco',
      estado: 'pendente',
      pergunta: '',
    })
  })

  it('número que não está no CV → bloqueada', () => {
    const [m] = prepararMelhorias(cv, '', [ia({ depois: 'Atendi 40 chamados por semana' })])
    expect(m.estado).toBe('bloqueada')
    expect(m.faltando).toContain('40')
  })

  it('só pergunta (sem reescrita) fica, com depois igual ao antes', () => {
    const [m] = prepararMelhorias(cv, '', [ia({ depois: 'Responsável por chamados de suporte', pergunta: 'Quantos por semana?' })])
    expect(m.depois).toBe(m.antes)
    expect(m.pergunta).toBe('Quantos por semana?')
  })

  it('descarta alvo inexistente, item sem mudança e sem pergunta, e repetidos', () => {
    const r = prepararMelhorias(cv, '', [
      ia({ bullet: 9 }),
      ia({ bullet: 1, depois: 'Criei painéis em Power BI' }),
      ia({}),
      ia({ depois: 'Outra versão' }),
    ])
    expect(r).toHaveLength(1)
  })
})

describe('comResposta', () => {
  const [base] = prepararMelhorias(cv, '', [ia({ pergunta: 'Quantos chamados por semana?' })])

  it('número da resposta pode entrar no texto', () => {
    const m = comResposta(cv, '', [], base, '40 por semana', 'Atendi 40 chamados de suporte por semana')
    expect(m).toMatchObject({ estado: 'pendente', resposta: '40 por semana', depois: 'Atendi 40 chamados de suporte por semana', faltando: [] })
  })

  it('número que nem o CV nem a resposta têm continua bloqueado', () => {
    const m = comResposta(cv, '', [], base, '40 por semana', 'Atendi 40 chamados com SLA de 98%')
    expect(m.estado).toBe('bloqueada')
    expect(m.faltando).toContain('98')
  })

  it('respostas de outros itens também valem como fato', () => {
    const m = comResposta(cv, '', ['Usei Tableau também'], base, 'cerca de 40', 'Atendi 40 chamados e montei painéis no Tableau')
    expect(m.estado).toBe('pendente')
  })
})

describe('aplicar e progresso (reuso do Adaptar)', () => {
  it('aceita entra no CV; progresso conta por seção', () => {
    const itens: Melhoria[] = prepararMelhorias(cv, '', [ia({}), ia({ tipo: 'resumo', experiencia: -1, bullet: -1, depois: 'Analista de dados com Power BI.' })])
    itens[0] = { ...itens[0], estado: 'aceita' }
    expect(aplicarSugestoes(cv, itens).experiencias[0].bullets[0]).toBe('Atendi chamados de suporte')
    expect(progressoPorSecao(itens)).toEqual([
      { secao: 'resumo', resolvidas: 0, total: 1 },
      { secao: 'experiencia', resolvidas: 1, total: 1 },
    ])
  })
})

describe('itensAtuais', () => {
  it('esconde pendentes cujo "antes" não bate mais com o CV; resolvidos ficam', () => {
    const [a, b] = prepararMelhorias(cv, '', [ia({}), ia({ bullet: 1, depois: 'Criei 3 painéis em Power BI', pergunta: '' })])
    const mudado: Cv = { ...cv, experiencias: [{ ...cv.experiencias[0], bullets: ['Atendi chamados de suporte', 'Outro texto'] }] }
    const r = itensAtuais(mudado, [{ ...a, estado: 'aceita' }, b])
    expect(r).toHaveLength(1)
    expect(r[0].estado).toBe('aceita')
  })
})
