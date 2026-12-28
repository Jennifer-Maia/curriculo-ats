import { describe, expect, it } from 'vitest'
import { conferirExtracao, conferirOmissoes } from './conferir-extracao'
import type { Cv } from './tipos'

const texto = `Ana Lima — Recife, PE — ana@ex.com
Analista de dados com foco em Power BI.
Experiência
Analista de Dados, Empresa X (mar/2021 – atual)
- Criei 12 painéis em Power BI para a diretoria
Formação: Estatística, UFPE, 2020
Habilidades: SQL, Python`

const cv: Cv = {
  contato: { nome: 'Ana Lima', email: 'ana@ex.com', telefone: '', local: 'Recife, PE' },
  resumo: 'Analista de dados com foco em Power BI.',
  experiencias: [
    {
      cargo: 'Analista de Dados',
      empresa: 'Empresa X',
      inicio: '2021-03',
      fim: null,
      bullets: ['Criei 12 painéis em Power BI para a diretoria'],
    },
  ],
  formacao: [{ curso: 'Estatística', instituicao: 'UFPE', conclusao: '2020' }],
  habilidades: ['SQL', 'Python'],
}

describe('conferirExtracao', () => {
  it('extração fiel ao texto não gera alerta (datas reformatadas não contam)', () => {
    expect(conferirExtracao(cv, texto)).toEqual([])
  })

  it('aponta número ou termo que não está no texto original, com a seção', () => {
    const inventado: Cv = {
      ...cv,
      experiencias: [{ ...cv.experiencias[0], bullets: ['Criei 40 painéis em Tableau'] }],
      habilidades: ['SQL', 'Python', 'Spark'],
    }
    expect(conferirExtracao(inventado, texto)).toEqual([
      { secao: 'Experiência', trecho: 'Criei 40 painéis em Tableau', faltando: ['40', 'Tableau'] },
      { secao: 'Habilidades', trecho: 'Spark', faltando: ['Spark'] },
    ])
  })
})

describe('conferirOmissoes (spec 0018)', () => {
  const comProjeto = `${texto}
Projetos
Validador de contratos antes da ingestão no Lakehouse
mar. 2021 – atual
https://github.com/ana/validador`

  it('CV completo não gera aviso', () => {
    expect(conferirOmissoes(cv, texto)).toEqual([])
  })

  it('aponta a linha que não entrou em nenhuma seção, e para quando ela entra', () => {
    const linha = 'Validador de contratos antes da ingestão no Lakehouse'
    expect(conferirOmissoes(cv, comProjeto)).toEqual([linha])
    expect(conferirOmissoes({ ...cv, projetos: [{ nome: linha, bullets: [] }] }, comProjeto)).toEqual([])
  })

  it('endereço que não está no texto é apontado', () => {
    const c: Cv = { ...cv, contato: { ...cv.contato, github: 'github.com/inventado' } }
    expect(conferirExtracao(c, texto)).toEqual([{ secao: 'Contato', trecho: 'github.com/inventado', faltando: ['github.com/inventado'] }])
  })
})
