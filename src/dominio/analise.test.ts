import { describe, expect, it } from 'vitest'
import { montarAnalise } from './analise'
import type { AvaliacaoIA, Cv, Vaga } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'ana@ex.com', telefone: '1', local: 'SP' },
  resumo: 'Engenheira de dados com foco em Databricks.',
  experiencias: [
    { cargo: 'Eng. de Dados', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Migrei 42 tabelas com PySpark'] },
  ],
  formacao: [{ curso: 'SI', instituicao: 'USP' }],
  habilidades: ['SQL', 'Python'],
}
const vaga: Vaga = {
  cargo: 'Engenheiro de Dados',
  empresa: 'Y',
  obrigatorios: ['PySpark em produção'],
  desejaveis: [],
  palavrasChave: ['Python', 'dbt'],
}
const evidencias = [{ requisito: 'PySpark em produção', obrigatorio: true, status: 'comprovado' as const }]
const ia: AvaliacaoIA = {
  nota: 80,
  resumo: 'Boa aderência.',
  achados: [
    { severidade: 'media', secao: 'resumo', mensagem: 'Resumo não cita PySpark', trecho: 'Engenheira de dados com foco em Databricks.' },
    { severidade: 'alta', secao: 'experiencia', mensagem: 'Trecho inventado', trecho: 'Liderei time de 20 pessoas' },
  ],
}

describe('montarAnalise', () => {
  const a = montarAnalise({ cv, vaga, evidencias, ia, hoje: '2026-11' })

  it('nota final = regras 60% + IA 40%, com faixa', () => {
    expect(a.notaIA).toBe(80)
    expect(a.notaFinal).toBe(Math.round(a.regras.total * 0.6 + 80 * 0.4))
    expect(['otimo', 'bom', 'melhorar']).toContain(a.faixa)
  })

  it('palavras-chave que tem e que faltam', () => {
    expect(a.palavras).toEqual({ tem: ['Python'], falta: ['dbt'] })
  })

  it('achados das regras e da IA agrupados por seção, mais graves primeiro', () => {
    const secoes = a.achadosPorSecao.map((g) => g.secao)
    expect(secoes).toContain('resumo')
    const experiencia = a.achadosPorSecao.find((g) => g.secao === 'experiencia')!
    expect(experiencia.achados[0].severidade).toBe('alta')
  })

  it('trecho citado pela IA que não existe no CV é removido (o achado fica)', () => {
    const inventado = a.achadosPorSecao.flatMap((g) => g.achados).find((x) => x.mensagem === 'Trecho inventado')!
    expect(inventado.trecho).toBe('')
    const real = a.achadosPorSecao.flatMap((g) => g.achados).find((x) => x.mensagem === 'Resumo não cita PySpark')!
    expect(real.trecho).toBe('Engenheira de dados com foco em Databricks.')
  })

  it('sem avaliação da IA, a nota final é só a das regras', () => {
    const s = montarAnalise({ cv, vaga, evidencias, ia: null, hoje: '2026-11' })
    expect(s.notaIA).toBeNull()
    expect(s.notaFinal).toBe(s.regras.total)
  })
})
