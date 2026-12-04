/**
 * Nota rápida das vagas sugeridas (spec 0008). Sem IA: só serve para ordenar a lista.
 * Olha as tecnologias de dados que a vaga cita e quantas delas aparecem no CV base.
 * A nota ATS de verdade continua sendo a da análise da vaga.
 */
import { contemTermo } from './texto'

/** Tecnologias comuns em vagas de dados (ordem = ordem em que aparecem no resultado). */
export const TERMOS_DADOS = [
  'SQL', 'Python', 'PySpark', 'Spark', 'Scala', 'Java', 'Pandas',
  'Databricks', 'Delta Lake', 'Lakehouse', 'Unity Catalog', 'Snowflake', 'dbt', 'Airflow', 'Kafka',
  'Azure', 'Data Factory', 'Synapse', 'AWS', 'Glue', 'Redshift', 'S3', 'GCP', 'BigQuery',
  'Power BI', 'Tableau', 'Looker',
  'PostgreSQL', 'SQL Server', 'Oracle', 'MongoDB', 'NoSQL',
  'Docker', 'Kubernetes', 'Terraform', 'Git', 'CI/CD', 'Linux',
]

export type NotaRapida = { nota: number | null; tem: string[]; falta: string[] }

export function notaRapida(textoVaga: string, textoCv: string): NotaRapida {
  const pedidos = TERMOS_DADOS.filter((t) => contemTermo(textoVaga, t))
  const tem = pedidos.filter((t) => contemTermo(textoCv, t))
  const falta = pedidos.filter((t) => !tem.includes(t))
  return { nota: pedidos.length ? Math.round((tem.length / pedidos.length) * 100) : null, tem, falta }
}

/** Maior nota primeiro; sem nota no fim; empate: a publicada mais recente. */
export function ordenarSugestoes<T extends { nota: number | null; publicadaEm: string | null }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1) || (b.publicadaEm ?? '').localeCompare(a.publicadaEm ?? ''))
}
