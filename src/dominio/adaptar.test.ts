import { describe, expect, it } from 'vitest'
import { aplicarSugestoes, daIA, prepararSugestoes, progressoPorSecao, sugestoesVigentes, type Sugestao } from './adaptar'
import type { Cv, SugestaoIA } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'ana@ex.com', telefone: '1', local: 'SP' },
  resumo: 'Analista de dados com experiência em Databricks.',
  experiencias: [
    {
      cargo: 'Analista de Dados',
      empresa: 'Empresa X',
      inicio: '2021-03',
      fim: null,
      bullets: ['Fiz painéis no Power BI para 3 diretorias', 'Automatizei cargas com Python'],
    },
  ],
  formacao: [],
  habilidades: ['Python', 'SQL', 'Power BI'],
}

const ia: SugestaoIA[] = [
  { alvo: { tipo: 'resumo' }, depois: 'Engenheira de dados com experiência em Databricks e Python.', motivo: 'Usa o título da vaga', ganho: 4 },
  { alvo: { tipo: 'bullet', experiencia: 0, bullet: 1 }, depois: 'Automatizei pipelines de carga com Python', motivo: 'Termo "pipelines" da vaga', ganho: 3 },
  { alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 }, depois: 'Criei 15 painéis no Tableau para 3 diretorias', motivo: 'inventou', ganho: 5 },
  { alvo: { tipo: 'bullet', experiencia: 5, bullet: 0 }, depois: 'não existe', motivo: 'índice ruim', ganho: 1 },
  { alvo: { tipo: 'habilidades' }, depois: 'SQL\nPython\nPower BI\nSpark', motivo: 'Ordem da vaga', ganho: 2 },
]

describe('prepararSugestoes', () => {
  const s = prepararSugestoes(cv, 'texto original do CV', ia)

  it('o "antes" vem do CV (não da IA) e índices inválidos são descartados', () => {
    expect(s).toHaveLength(4)
    expect(s[0]).toMatchObject({ secao: 'resumo', antes: cv.resumo, estado: 'pendente' })
    expect(s[1]).toMatchObject({ secao: 'experiencia', antes: 'Automatizei cargas com Python', estado: 'pendente' })
  })

  it('número ou ferramenta que não está no CV bloqueia a sugestão e diz o que falta', () => {
    expect(s[2]).toMatchObject({ estado: 'bloqueada', faltando: ['15', 'Tableau'] })
  })

  it('habilidade nova que não está no CV bloqueia; reordenar não', () => {
    expect(s[3]).toMatchObject({ secao: 'habilidades', estado: 'bloqueada', faltando: ['Spark'] })
    const reordenar = prepararSugestoes(cv, '', [{ alvo: { tipo: 'habilidades' }, depois: 'SQL\nPython\nPower BI', motivo: '', ganho: 1 }])
    expect(reordenar[0].estado).toBe('pendente')
  })

  it('sugestão igual ao original é descartada', () => {
    const iguais = prepararSugestoes(cv, '', [{ alvo: { tipo: 'resumo' }, depois: cv.resumo, motivo: '', ganho: 0 }])
    expect(iguais).toEqual([])
  })

  it('termo que só existe no texto original importado também vale', () => {
    const r = prepararSugestoes(cv, 'Certificação Databricks Associate', [
      { alvo: { tipo: 'resumo' }, depois: 'Analista com certificação Databricks Associate.', motivo: '', ganho: 1 },
    ])
    expect(r[0].estado).toBe('pendente')
  })
})

describe('aplicarSugestoes', () => {
  it('aplica só aceitas e editadas (com o texto editado)', () => {
    const base = prepararSugestoes(cv, '', ia)
    const decididas: Sugestao[] = base.map((x, i) =>
      i === 0 ? { ...x, estado: 'aceita' } : i === 1 ? { ...x, estado: 'editada', editado: 'Automatizei pipelines com Python' } : x,
    )
    const novo = aplicarSugestoes(cv, decididas)
    expect(novo.resumo).toBe('Engenheira de dados com experiência em Databricks e Python.')
    expect(novo.experiencias[0].bullets).toEqual(['Fiz painéis no Power BI para 3 diretorias', 'Automatizei pipelines com Python'])
    expect(novo.habilidades).toEqual(cv.habilidades)
    expect(cv.resumo).toBe('Analista de dados com experiência em Databricks.') // não altera o original
  })

  it('habilidades aceitas viram a nova lista', () => {
    const [h] = prepararSugestoes(cv, '', [{ alvo: { tipo: 'habilidades' }, depois: 'SQL\nPython\nPower BI', motivo: '', ganho: 1 }])
    expect(aplicarSugestoes(cv, [{ ...h, estado: 'aceita' }]).habilidades).toEqual(['SQL', 'Python', 'Power BI'])
  })
})

describe('proteções da adaptação (spec 0018)', () => {
  it('habilidade que a IA esqueceu volta para o fim da lista', () => {
    const [h] = prepararSugestoes(cv, '', [{ alvo: { tipo: 'habilidades' }, depois: 'SQL', motivo: '', ganho: 1 }])
    expect(h.depois).toBe('SQL\nPython\nPower BI')
  })

  it('se o CV base mudou, a sugestão antiga não cai em outra experiência', () => {
    const s = prepararSugestoes(cv, '', [ia[1]])
    const nova = { cargo: 'Engenheira', empresa: 'Nova', inicio: '2026-01', fim: null, bullets: ['a', 'b'] }
    expect(sugestoesVigentes(cv, s)).toHaveLength(1)
    expect(sugestoesVigentes({ ...cv, experiencias: [nova, ...cv.experiencias] }, s)).toEqual([])
  })
})

describe('progressoPorSecao', () => {
  it('conta resolvidas (aceita, editada, recusada) por seção', () => {
    const base = prepararSugestoes(cv, '', ia)
    const p = progressoPorSecao(base.map((x, i) => (i === 1 ? { ...x, estado: 'recusada' } : x)))
    expect(p).toEqual([
      { secao: 'resumo', resolvidas: 0, total: 1 },
      { secao: 'experiencia', resolvidas: 1, total: 2 },
      { secao: 'habilidades', resolvidas: 0, total: 1 },
    ])
  })
})

describe('daIA', () => {
  it('converte o formato plano da IA', () => {
    expect(daIA({ tipo: 'bullet', experiencia: 1, bullet: 2, depois: 'x', motivo: 'm', ganho: 3 })).toEqual({
      alvo: { tipo: 'bullet', experiencia: 1, bullet: 2 },
      depois: 'x',
      motivo: 'm',
      ganho: 3,
    })
    expect(daIA({ tipo: 'resumo', experiencia: -1, bullet: -1, depois: 'x', motivo: '', ganho: 0 }).alvo).toEqual({ tipo: 'resumo' })
  })
})

describe('adaptação mais inteligente (spec 0020)', () => {
  const comOracle: Cv = {
    ...cv,
    experiencias: [
      { ...cv.experiencias[0], bullets: ['- Automatizei cargas com Python'] },
      { cargo: 'Estágio', empresa: 'Z', inicio: '2020-01', fim: '2021-01', bullets: ['Investiguei dados em Oracle'] },
    ],
  }
  const vaga = { obrigatorios: ['SQL'], desejaveis: ['Oracle: PL/SQL e ODI'], palavrasChave: [] }

  it('Oracle entra nas habilidades mesmo se a IA esquecer a lista ou não a mandar', () => {
    const semLista = prepararSugestoes(comOracle, '', [], { vaga })
    expect(semLista[0]).toMatchObject({ depois: 'Python\nSQL\nPower BI\nOracle', estado: 'pendente' })
    const [h] = prepararSugestoes(comOracle, '', [{ alvo: { tipo: 'habilidades' }, depois: 'SQL, Python', motivo: 'm', ganho: 1 }], { vaga })
    expect(h.depois).toBe('SQL\nPython\nPower BI\nOracle')
    expect(prepararSugestoes(comOracle, '', [], { vaga, negados: ['Oracle'] })).toEqual([])
  })

  it('ferramenta de outro emprego bloqueia, até a pessoa confirmar', () => {
    const s: SugestaoIA[] = [{ alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 }, depois: '- Automatizei cargas com Python e Oracle', motivo: '', ganho: 1 }]
    expect(prepararSugestoes(comOracle, '', s)[0]).toMatchObject({ estado: 'bloqueada', faltando: ['Oracle'], depois: 'Automatizei cargas com Python e Oracle' })
    expect(prepararSugestoes(comOracle, '', s, { confirmados: 'Oracle' })[0].estado).toBe('pendente')
  })

  it('tirar o marcador do CV base não derruba a sugestão já feita', () => {
    const s = prepararSugestoes(comOracle, '', [{ alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 }, depois: 'Automatizei com Python', motivo: '', ganho: 1 }])
    const limpo = { ...comOracle, experiencias: [{ ...comOracle.experiencias[0], bullets: ['Automatizei cargas com Python'] }] }
    expect(sugestoesVigentes(limpo, s)).toHaveLength(1)
  })
})
