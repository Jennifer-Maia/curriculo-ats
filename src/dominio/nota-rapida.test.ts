import { describe, expect, it } from 'vitest'
import { notaRapida, ordenarSugestoes } from './nota-rapida'

const CV = 'Databricks, PySpark, SQL, Python, Delta Lake, Unity Catalog, AWS, Git'

describe('notaRapida', () => {
  it('nota = parte das tecnologias pedidas que o CV tem', () => {
    const r = notaRapida('Experiência com Databricks, Azure Data Factory, SQL e PySpark.', CV)
    expect(r.tem).toEqual(['SQL', 'PySpark', 'Databricks'])
    expect(r.falta).toEqual(['Azure', 'Data Factory'])
    expect(r.nota).toBe(60)
  })

  it('ignora maiúsculas e acentos e não confunde Spark com PySpark', () => {
    const r = notaRapida('conhecimento em pyspark', 'Apache Spark')
    expect(r.falta).toEqual(['PySpark'])
    expect(r.tem).toEqual([])
  })

  it('vaga sem tecnologia conhecida: sem nota', () => {
    expect(notaRapida('Vaga de dados com boa comunicação.', CV).nota).toBeNull()
  })
})

describe('ordenarSugestoes', () => {
  it('maior nota primeiro; sem nota no fim; empate pela mais recente', () => {
    const lista = [
      { id: 'a', nota: null, publicadaEm: '2026-12-04' },
      { id: 'b', nota: 50, publicadaEm: '2026-12-01' },
      { id: 'c', nota: 90, publicadaEm: '2026-11-01' },
      { id: 'd', nota: 50, publicadaEm: '2026-12-03' },
    ]
    expect(ordenarSugestoes(lista).map((v) => v.id)).toEqual(['c', 'd', 'b', 'a'])
  })
})
