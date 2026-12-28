import { describe, expect, it } from 'vitest'
import { calcularNotaRegras, faixaDaNota, notaFinal, palavrasChaveDoCv, PESOS_REGRAS } from './nota-regras'
import type { Cv, Vaga } from './tipos'

const HOJE = '2026-11'

function cvBom(): Cv {
  return {
    contato: {
      nome: 'Ana Souza',
      email: 'ana@exemplo.com',
      telefone: '(11) 90000-0000',
      local: 'São Paulo, SP',
    },
    resumo: 'Engenheira de Dados com foco em pipelines em Python e SQL.',
    experiencias: [
      {
        cargo: 'Engenheira de Dados',
        empresa: 'Empresa A',
        inicio: '2022-01',
        fim: null,
        bullets: [
          'Migrei 42 tabelas para o Databricks.',
          'Reduzi em 35% o tempo de carga com PySpark.',
        ],
      },
      {
        cargo: 'Analista de BI',
        empresa: 'Empresa B',
        inicio: '2019-03',
        fim: '2021-12',
        bullets: ['Criei 12 dashboards em Power BI.', 'Atendi 3 diretorias.'],
      },
    ],
    formacao: [{ curso: 'Sistemas de Informação', instituicao: 'USP', conclusao: '2018-12' }],
    habilidades: ['Python', 'SQL', 'Databricks', 'Power BI'],
  }
}

const vaga: Vaga = {
  cargo: 'Engenheira de Dados',
  empresa: 'Empresa X',
  obrigatorios: ['Python', 'SQL'],
  desejaveis: ['Databricks', 'Power BI'],
  palavrasChave: ['pipelines'],
}

function parte(r: ReturnType<typeof calcularNotaRegras>, id: string) {
  const p = r.partes.find((x) => x.id === id)
  if (!p) throw new Error(`parte ${id} não existe`)
  return p
}

describe('PESOS_REGRAS', () => {
  it('somam 100 (pesos ficam num só lugar)', () => {
    expect(Object.values(PESOS_REGRAS).reduce((a, b) => a + b, 0)).toBe(100)
  })
})

describe('calcularNotaRegras', () => {
  it('dá 100 para um CV completo e alinhado à vaga, sem achados', () => {
    const r = calcularNotaRegras(cvBom(), vaga, HOJE)
    expect(r.total).toBe(100)
    expect(r.partes.flatMap((p) => p.achados)).toEqual([])
  })

  it('CV completo que não tem nada do que a vaga pede fica com nota baixa', () => {
    const r = calcularNotaRegras(cvBom(), { ...vaga, obrigatorios: ['Java'], desejaveis: ['Kafka'], palavrasChave: ['Scala'] }, HOJE)
    expect(r.total).toBe(30)
  })

  it('termo que só aparece em projeto ou curso conta', () => {
    const cv: Cv = { ...cvBom(), projetos: [{ nome: 'P', bullets: ['Usei Kafka'] }], cursos: [{ nome: 'Terraform', instituicao: 'X' }] }
    expect(palavrasChaveDoCv(cv, ['Kafka', 'Terraform']).falta).toEqual([])
  })

  it('é determinística: mesma entrada, mesmo resultado', () => {
    expect(calcularNotaRegras(cvBom(), vaga, HOJE)).toEqual(calcularNotaRegras(cvBom(), vaga, HOJE))
  })

  it('mostra a decomposição: o total é a soma das partes', () => {
    const cv = cvBom()
    cv.contato.telefone = ''
    const r = calcularNotaRegras(cv, { ...vaga, obrigatorios: ['Python', 'Airflow'] }, HOJE)
    const soma = r.partes.reduce((a, p) => a + p.pontos, 0)
    expect(r.total).toBe(Math.round(soma))
    expect(r.partes.map((p) => p.id)).toEqual(Object.keys(PESOS_REGRAS))
  })

  it('obrigatório que falta tira pontos na proporção e vira achado de severidade alta', () => {
    const r = calcularNotaRegras(cvBom(), { ...vaga, obrigatorios: ['Python', 'Airflow'] }, HOJE)
    const p = parte(r, 'obrigatorios')
    expect(p.pontos).toBe(PESOS_REGRAS.obrigatorios / 2)
    expect(p.achados).toEqual([
      { severidade: 'alta', secao: 'habilidades', mensagem: 'Falta requisito obrigatório: "Airflow"' },
    ])
  })

  it('desejável ou palavra-chave que falta vira achado de severidade média', () => {
    const r = calcularNotaRegras(cvBom(), { ...vaga, palavrasChave: ['pipelines', 'Kafka'] }, HOJE)
    const p = parte(r, 'desejaveis')
    expect(p.pontos).toBeCloseTo((PESOS_REGRAS.desejaveis * 3) / 4)
    expect(p.achados.map((a) => [a.severidade, a.mensagem])).toEqual([
      ['media', 'Falta palavra-chave desejável: "Kafka"'],
    ])
  })

  it('vaga sem requisitos não tira pontos', () => {
    const r = calcularNotaRegras(cvBom(), { ...vaga, obrigatorios: [], desejaveis: [], palavrasChave: [] }, HOJE)
    expect(parte(r, 'obrigatorios').pontos).toBe(PESOS_REGRAS.obrigatorios)
    expect(parte(r, 'desejaveis').pontos).toBe(PESOS_REGRAS.desejaveis)
  })

  it('seção padrão ausente vira achado', () => {
    const cv = cvBom()
    cv.formacao = []
    const p = parte(calcularNotaRegras(cv, vaga, HOJE), 'secoes')
    expect(p.pontos).toBeCloseTo((PESOS_REGRAS.secoes * 4) / 5)
    expect(p.achados).toEqual([{ severidade: 'alta', secao: 'formacao', mensagem: 'Seção "Formação" vazia' }])
  })

  it('contato incompleto vira achado', () => {
    const cv = cvBom()
    cv.contato.telefone = ' '
    const p = parte(calcularNotaRegras(cv, vaga, HOJE), 'contato')
    expect(p.pontos).toBeCloseTo((PESOS_REGRAS.contato * 3) / 4)
    expect(p.achados).toEqual([{ severidade: 'alta', secao: 'contato', mensagem: 'Contato sem telefone' }])
  })

  it('acusa datas inconsistentes: fim antes do início, data no futuro e ordem errada', () => {
    const cv = cvBom()
    cv.experiencias[0].inicio = '2027-01' // futuro
    cv.experiencias[1].fim = '2018-01' // antes do início (2019-03)
    const r = calcularNotaRegras(cv, vaga, HOJE)
    expect(parte(r, 'datas').achados.map((a) => a.mensagem)).toEqual([
      'Engenheira de Dados (Empresa A): data no futuro',
      'Analista de BI (Empresa B): fim antes do início',
    ])
    expect(parte(r, 'datas').pontos).toBe(0)

    const fora = cvBom()
    fora.experiencias.reverse()
    expect(parte(calcularNotaRegras(fora, vaga, HOJE), 'datas').achados).toEqual([
      { severidade: 'baixa', secao: 'experiencia', mensagem: 'Experiências fora da ordem (mais recente primeiro)' },
    ])
  })

  it('valoriza bullets com número (meta: metade ou mais)', () => {
    const cv = cvBom()
    cv.experiencias[0].bullets = ['Migrei tabelas.', 'Melhorei cargas.']
    cv.experiencias[1].bullets = ['Criei 12 dashboards.', 'Atendi diretorias.']
    const p = parte(calcularNotaRegras(cv, vaga, HOJE), 'bulletsComNumero')
    expect(p.pontos).toBeCloseTo(PESOS_REGRAS.bulletsComNumero / 2) // 1 de 4 = 25%, meta 50%
    expect(p.achados[0].severidade).toBe('media')
  })

  it('penaliza CV longo demais (mais de ~2 páginas)', () => {
    const cv = cvBom()
    cv.resumo = 'palavra '.repeat(1500)
    const p = parte(calcularNotaRegras(cv, vaga, HOJE), 'tamanho')
    expect(p.pontos).toBeLessThan(PESOS_REGRAS.tamanho)
    expect(p.achados[0].mensagem).toMatch(/longo/)
  })

  it('acusa tabela/colunas no texto importado (ATS lê mal)', () => {
    const cv = cvBom()
    cv.textoOriginal = 'Habilidades | Nível | Anos\nPython | Avançado | 5'
    const p = parte(calcularNotaRegras(cv, vaga, HOJE), 'formato')
    expect(p.pontos).toBe(0)
    expect(p.achados[0].mensagem).toMatch(/tabela/)
  })
})

describe('calcularNotaRegras com requisitos × experiência', () => {
  const vagaLonga: Vaga = {
    ...vaga,
    obrigatorios: ['SQL avançado com otimização de queries', 'Experiência com dbt'],
    desejaveis: ['Docker'],
    palavrasChave: ['Python', 'Airflow'],
  }
  const evidencias = [
    { requisito: 'SQL avançado com otimização de queries', obrigatorio: true, status: 'comprovado' as const },
    { requisito: 'Experiência com dbt', obrigatorio: true, status: 'parcial' as const },
    { requisito: 'Docker', obrigatorio: false, status: 'falta' as const },
  ]

  it('obrigatórios usam o resultado da comparação (comprovado 1, parcial ½, falta 0)', () => {
    const p = parte(calcularNotaRegras(cvBom(), vagaLonga, HOJE, evidencias), 'obrigatorios')
    expect(p.pontos).toBeCloseTo(PESOS_REGRAS.obrigatorios * 0.75)
    expect(p.achados).toEqual([
      { severidade: 'media', secao: 'experiencia', mensagem: 'Requisito só parcialmente comprovado: "Experiência com dbt"' },
    ])
  })

  it('desejáveis: média entre a comparação dos desejáveis e as palavras-chave', () => {
    const p = parte(calcularNotaRegras(cvBom(), vagaLonga, HOJE, evidencias), 'desejaveis')
    // desejáveis: Docker falta → 0; palavras-chave: Python tem, Airflow falta → ½
    expect(p.pontos).toBeCloseTo(PESOS_REGRAS.desejaveis * 0.25)
    expect(p.achados.map((a) => a.mensagem)).toEqual([
      'Falta requisito desejável: "Docker"',
      'Falta palavra-chave desejável: "Airflow"',
    ])
  })

  it('sem comparação feita, continua como antes (busca do termo no texto)', () => {
    const r = calcularNotaRegras(cvBom(), vaga, HOJE)
    expect(r.total).toBe(100)
  })
})

describe('palavrasChaveDoCv', () => {
  it('separa as palavras-chave da vaga em "tem" e "falta", sem repetir', () => {
    expect(palavrasChaveDoCv(cvBom(), ['Python', 'Airflow', 'python', 'Databricks'])).toEqual({
      tem: ['Python', 'Databricks'],
      falta: ['Airflow'],
    })
  })
})

describe('faixaDaNota', () => {
  it.each([
    [100, 'otimo'],
    [85, 'otimo'],
    [84, 'bom'],
    [70, 'bom'],
    [69, 'melhorar'],
    [0, 'melhorar'],
  ])('%i → %s', (nota, faixa) => {
    expect(faixaDaNota(nota)).toBe(faixa)
  })
})

describe('notaFinal', () => {
  it('combina regras (60%) e IA (40%)', () => {
    expect(notaFinal(80, 50)).toBe(68)
  })

  it('sem nota da IA, usa só as regras', () => {
    expect(notaFinal(80, null)).toBe(80)
  })
})
