import { describe, expect, it } from 'vitest'
import { conferirExtracao } from './conferir-extracao'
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
