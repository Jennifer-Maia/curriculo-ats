import { describe, expect, it } from 'vitest'
import type { Sugestao } from './adaptar'
import { aplicarAjuste, aplicarRespostas, pedidoDeAjuste, pedidoDeReescrita, reescreverHabilidades, type Respostas } from './confirmar'
import type { Cv } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados com Python.',
  experiencias: [],
  formacao: [],
  habilidades: ['SQL'],
}

const s: Sugestao = {
  id: 's0',
  alvo: { tipo: 'resumo' },
  secao: 'resumo',
  antes: cv.resumo,
  depois: 'Engenheira com Python, GitHub, DataViz e Kafka.',
  motivo: 'm',
  ganho: 3,
  estado: 'bloqueada',
  faltando: ['GitHub', 'DataViz', 'Kafka'],
}

const respostas: Respostas = {
  GitHub: { nivel: 'sim', detalhe: 'uso há 2 anos' },
  DataViz: { nivel: 'pouco', detalhe: '' },
  Kafka: { nivel: 'nao', detalhe: '' },
}

describe('confirmar fatos', () => {
  it('pedido separa o que é verdade, o que sabe pouco e o que deve sair', () => {
    const p = pedidoDeReescrita(cv, s, respostas)
    expect(p.antes).toBe(s.depois)
    expect(p.resposta).toContain('GitHub: é verdade (uso há 2 anos)')
    expect(p.resposta).toMatch(/DataViz: .*pouco/)
    expect(p.resposta).not.toContain('Kafka')
    expect(p.problema).toContain('Kafka')
  })

  it('sem nenhum fato verdadeiro, a resposta não fica vazia', () => {
    const p = pedidoDeReescrita(cv, { ...s, faltando: ['Kafka'] }, respostas)
    expect(p.resposta.length).toBeGreaterThan(0)
    expect(p.problema).toContain('Kafka')
  })

  it('texto só com fatos confirmados volta para pendente', () => {
    const nova = aplicarRespostas(cv, '', { ...s, editado: 'velho' }, respostas, 'Engenheira com Python e GitHub; base em DataViz.')
    expect(nova).toMatchObject({ estado: 'pendente', faltando: [], depois: 'Engenheira com Python e GitHub; base em DataViz.' })
    expect(nova.editado).toBeUndefined()
  })

  it('"não tenho" que sobrou no texto continua bloqueado', () => {
    const nova = aplicarRespostas(cv, '', s, respostas, 'Engenheira com Python e Kafka.')
    expect(nova.estado).toBe('bloqueada')
    expect(nova.faltando).toEqual(['Kafka'])
  })

  it('texto vazio da IA é erro', () => {
    expect(() => aplicarRespostas(cv, '', s, respostas, '  ')).toThrow()
  })

  it('habilidades: mantém, marca básico ou tira, sem IA', () => {
    const h: Sugestao = { ...s, alvo: { tipo: 'habilidades' }, secao: 'habilidades', depois: 'SQL\nGitHub\nDataViz\nKafka' }
    const texto = reescreverHabilidades(h, respostas)
    expect(texto).toBe('SQL\nGitHub\nDataViz (básico)')
    expect(aplicarRespostas(cv, '', h, respostas, texto)).toMatchObject({ estado: 'pendente', faltando: [] })
  })

  it('o comentário geral vai junto na resposta para a IA', () => {
    const p = pedidoDeReescrita(cv, s, respostas, 'Uso GitHub só em projetos pessoais.')
    expect(p.resposta).toContain('Uso GitHub só em projetos pessoais.')
  })

  it('palavra de nível: só "É verdade" libera; "Sei um pouco" não', () => {
    const nivel: Sugestao = { ...s, depois: 'Especialista em Python.', faltando: ['especialista'] }
    const pouco = aplicarRespostas(cv, '', nivel, { especialista: { nivel: 'pouco', detalhe: '' } }, 'Especialista em Python.')
    expect(pouco).toMatchObject({ estado: 'bloqueada', faltando: ['Especialista'] })
    const sim = aplicarRespostas(cv, '', nivel, { especialista: { nivel: 'sim', detalhe: '' } }, 'Especialista em Python.')
    expect(sim.estado).toBe('pendente')
  })
})

describe('pedir ajuste', () => {
  const pendente: Sugestao = { ...s, depois: 'Especialista em Python.', estado: 'aceita', faltando: [] }

  it('o pedido vai para a IA com o texto atual e a regra de não inventar', () => {
    const p = pedidoDeAjuste(cv, pendente, 'não sou especialista, só tenho conhecimentos')
    expect(p).toMatchObject({ cv, antes: 'Especialista em Python.', resposta: 'não sou especialista, só tenho conhecimentos' })
    expect(p.problema).toMatch(/ajuste/i)
  })

  it('texto novo sem fato novo volta para pendente', () => {
    const nova = aplicarAjuste(cv, '', pendente, {}, 'Analista de dados com conhecimentos em Python.')
    expect(nova).toMatchObject({ estado: 'pendente', faltando: [], depois: 'Analista de dados com conhecimentos em Python.' })
  })

  it('texto novo com fato novo fica bloqueado; fato já confirmado antes não bloqueia de novo', () => {
    expect(aplicarAjuste(cv, '', pendente, {}, 'Python e Kafka.')).toMatchObject({ estado: 'bloqueada', faltando: ['Kafka'] })
    expect(aplicarAjuste(cv, '', pendente, respostas, 'Python e GitHub.')).toMatchObject({ estado: 'pendente' })
  })
})
