import { describe, expect, it } from 'vitest'
import { diagnosticarCv } from './diagnostico-cv'
import type { Cv } from './tipos'

const bom: Cv = {
  contato: { nome: 'Ana', email: 'a@b.c', telefone: '1', local: 'SP', linkedin: 'linkedin.com/in/ana' },
  resumo: 'Engenheira de dados com quatro anos em pipelines Python e SQL, modelagem Medallion, governança com Unity Catalog e migração de relatórios legados para o Lakehouse em parceria com times de negócio.',
  experiencias: [{ cargo: 'AE', empresa: 'X', inicio: '2024-01', fim: null, bullets: ['Modelei 157 tabelas da camada Gold'] }],
  formacao: [{ curso: 'ADS', instituicao: 'U' }],
  habilidades: ['Python', 'SQL', 'PySpark', 'Databricks', 'Git'],
}

describe('diagnosticarCv', () => {
  it('CV bom não tem achados', () => {
    expect(diagnosticarCv(bom)).toEqual([])
  })

  it('é determinístico', () => {
    const cv = { ...bom, resumo: '' }
    expect(diagnosticarCv(cv)).toEqual(diagnosticarCv(cv))
  })

  it('contato incompleto', () => {
    const r = diagnosticarCv({ ...bom, contato: { nome: 'Ana', email: '', telefone: '', local: 'SP' } })
    expect(r.filter((a) => a.secao === 'contato').map((a) => a.mensagem)).toEqual([
      'Falta e-mail no contato.',
      'Falta telefone no contato.',
      'Falta o link do LinkedIn.',
    ])
  })

  it('resumo vazio, curto ou longo', () => {
    expect(diagnosticarCv({ ...bom, resumo: '' })).toContainEqual(
      expect.objectContaining({ secao: 'resumo', severidade: 'alta', alvo: { tipo: 'resumo' } }),
    )
    expect(diagnosticarCv({ ...bom, resumo: 'Analista de dados.' })[0].mensagem).toMatch(/curto/)
    expect(diagnosticarCv({ ...bom, resumo: 'palavra '.repeat(95) })[0].mensagem).toMatch(/longo/)
  })

  it('bullet sem número, começo fraco e bullet longo apontam o bullet', () => {
    const cv: Cv = {
      ...bom,
      experiencias: [
        {
          ...bom.experiencias[0],
          bullets: ['Modelei 157 tabelas', 'Responsável por relatórios mensais', 'Fiz ' + 'muitas coisas '.repeat(20)],
        },
      ],
    }
    const r = diagnosticarCv(cv)
    const b1 = r.filter((a) => a.alvo?.tipo === 'bullet' && a.alvo.bullet === 1).map((a) => a.mensagem)
    expect(b1).toEqual(['Começa de forma fraca ("Responsável por"): prefira um verbo de ação (ex.: "Criei", "Reduzi").', 'Sem número: dá para medir (quantidade, %, tempo)?'])
    const b2 = r.filter((a) => a.alvo?.tipo === 'bullet' && a.alvo.bullet === 2).map((a) => a.mensagem)
    expect(b2).toContain('Frase longa (41 palavras): tente até 35.')
  })

  it('experiência sem bullets ou com bullets demais', () => {
    const sem = diagnosticarCv({ ...bom, experiencias: [{ ...bom.experiencias[0], bullets: [] }] })
    expect(sem).toContainEqual(expect.objectContaining({ secao: 'experiencia', severidade: 'alta' }))
    const muitos = diagnosticarCv({
      ...bom,
      experiencias: [{ ...bom.experiencias[0], bullets: Array.from({ length: 7 }, (_, i) => `Criei ${i + 1} painéis`) }],
    })
    expect(muitos.map((a) => a.mensagem)).toContain('AE — X: 7 bullets; até 6 deixa mais fácil de ler.')
  })

  it('formação vazia e habilidades poucas ou demais', () => {
    expect(diagnosticarCv({ ...bom, formacao: [] }).map((a) => a.secao)).toEqual(['formacao'])
    expect(diagnosticarCv({ ...bom, habilidades: ['SQL'] })[0].mensagem).toMatch(/Poucas habilidades/)
    const muitas = Array.from({ length: 26 }, (_, i) => `H${i}`)
    expect(diagnosticarCv({ ...bom, habilidades: muitas })[0].mensagem).toMatch(/Muitas habilidades/)
  })
})
