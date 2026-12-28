import { describe, expect, it } from 'vitest'
import { numerosPerdidos, checarSugestao } from './nunca-inventar'

const cvBase = `
Engenheira de Dados — WAP Tecnologia (2021–2024)
- Migrei 42 tabelas do SQL Server para o Databricks, reduzindo o tempo de carga em 35%.
- Criei pipelines em Python e PySpark que processam 1.200.000 registros por dia.
- Implementei governança com Unity Catalog e Genie Code.
Analista de BI — Loja Azul (2019–2021)
- Dashboards em Power BI para 3 diretorias.
`

describe('checarSugestao — nunca inventar', () => {
  it('aprova reescrita que só reorganiza fatos do CV base', () => {
    const r = checarSugestao(cvBase, 'Reduzi em 35% o tempo de carga ao migrar 42 tabelas para o Databricks.')
    expect(r.aprovada).toBe(true)
    expect(r.faltando).toEqual([])
  })

  it('bloqueia número que não existe no CV base', () => {
    const r = checarSugestao(cvBase, 'Migrei 50 tabelas para o Databricks.')
    expect(r.aprovada).toBe(false)
    expect(r.faltando).toEqual([{ tipo: 'numero', valor: '50' }])
  })

  it('bloqueia porcentagem inventada', () => {
    const r = checarSugestao(cvBase, 'Reduzi o tempo de carga em 60%.')
    expect(r.faltando).toEqual([{ tipo: 'numero', valor: '60' }])
  })

  it('bloqueia ferramenta que não está no CV base', () => {
    const r = checarSugestao(cvBase, 'Criei pipelines em Python e Airflow.')
    expect(r.aprovada).toBe(false)
    expect(r.faltando).toEqual([{ tipo: 'termo', valor: 'Airflow' }])
  })

  it('bloqueia empresa e ano inventados', () => {
    const r = checarSugestao(cvBase, 'Engenheira de Dados na Nubank desde 2018.')
    expect(r.faltando).toEqual([
      { tipo: 'termo', valor: 'Nubank' },
      { tipo: 'numero', valor: '2018' },
    ])
  })

  it('aceita número escrito com ou sem separador de milhar', () => {
    expect(checarSugestao(cvBase, 'Processo 1200000 registros por dia.').aprovada).toBe(true)
    expect(checarSugestao(cvBase, 'Processo 1.200.000 registros por dia.').aprovada).toBe(true)
  })

  it('ignora maiúsculas, acentos e plural simples', () => {
    expect(checarSugestao(cvBase, 'Uso de PYTHON e pyspark; vários Dashboards em Power BI.').aprovada).toBe(true)
    expect(checarSugestao('Atuei com governança de KPI.', 'Defini KPIs com governança.').aprovada).toBe(true)
  })

  it('não trata palavra comum no início da frase como ferramenta', () => {
    const r = checarSugestao(cvBase, 'Liderei a migração de 42 tabelas. Entreguei pipelines em Python.')
    expect(r.aprovada).toBe(true)
  })

  it('no início da frase, só checa palavra com cara técnica (limite conhecido)', () => {
    // "Kubernetes" no início parece palavra comum ("Liderei") e passa; "Node.js" tem ponto e é checado.
    // No meio da frase, qualquer nome com maiúscula é checado (ver teste do Airflow).
    const r = checarSugestao(cvBase, 'Kubernetes e Node.js no dia a dia.')
    expect(r.faltando.map((f) => f.valor)).toEqual(['Node.js'])
    const r2 = checarSugestao(cvBase, 'Uso Kubernetes no dia a dia.')
    expect(r2.faltando.map((f) => f.valor)).toEqual(['Kubernetes'])
  })

  it('não repete o mesmo fato faltando', () => {
    const r = checarSugestao(cvBase, 'Usei Airflow. Depois, mais Airflow.')
    expect(r.faltando).toEqual([{ tipo: 'termo', valor: 'Airflow' }])
  })

  it('bloqueia palavra de nível que o CV base não tem (exagero)', () => {
    const r = checarSugestao(cvBase, 'Engenheira especialista em Databricks, com sólida experiência em PySpark.')
    expect(r.aprovada).toBe(false)
    expect(r.faltando).toEqual([
      { tipo: 'nivel', valor: 'especialista' },
      { tipo: 'nivel', valor: 'sólida' },
    ])
  })

  it('palavra de nível que já está no CV base passa', () => {
    const r = checarSugestao(`${cvBase}\nEspecialista em Power BI.`, 'Especialista em Power BI, com dashboards para 3 diretorias.')
    expect(r.aprovada).toBe(true)
  })

  it('nível no masculino/feminino e plural conta como a mesma palavra', () => {
    expect(checarSugestao(cvBase, 'Conhecimentos avançados de Python.').faltando).toEqual([{ tipo: 'nivel', valor: 'avançados' }])
    expect(checarSugestao(`${cvBase}\nPython avançado.`, 'Conhecimentos avançados de Python.').aprovada).toBe(true)
  })
})

it('numerosPerdidos: mostra o resultado medido que sumiu na reescrita', () => {
  expect(numerosPerdidos('Modelei 157 tabelas em 2 anos', 'Modelei tabelas em 2 anos')).toEqual(['157'])
  expect(numerosPerdidos('Modelei 157 tabelas', 'Criei 157 tabelas Gold')).toEqual([])
})
