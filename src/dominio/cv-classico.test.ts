import { describe, expect, it } from 'vitest'
import { mesAno, montarCvClassico, nomeArquivoPdf, paraWinAnsi, periodo } from './cv-classico'
import type { Cv } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana Souza', email: 'ana@ex.com', telefone: '(41) 9999-0000', local: 'Curitiba', linkedin: 'linkedin.com/in/ana' },
  resumo: 'Engenheira de dados com Python.',
  experiencias: [
    { cargo: 'Analytics Engineer', empresa: 'WAP', inicio: '2025-05', fim: null, bullets: ['Modelei 157 tabelas', 'Migrei 52% dos relatórios'] },
    { cargo: 'Analista de Suporte', empresa: 'Grupo P', inicio: '2022-07', fim: '2024-01', bullets: [] },
  ],
  formacao: [{ curso: 'Tecnólogo em ADS', instituicao: 'UNINTER', conclusao: '2024-04' }],
  habilidades: ['Python', 'SQL', 'PySpark'],
  idiomas: ['Inglês intermediário'],
}

describe('datas no formato BR', () => {
  it('AAAA-MM vira "mês. ano"', () => {
    expect(mesAno('2025-05')).toBe('mai. 2025')
    expect(mesAno('2024-12')).toBe('dez. 2024')
  })
  it('formato desconhecido fica como veio', () => {
    expect(mesAno('2024')).toBe('2024')
    expect(mesAno('')).toBe('')
  })
  it('período com emprego atual', () => {
    expect(periodo('2025-05', null)).toBe('mai. 2025 – atual')
    expect(periodo('2022-07', '2024-01')).toBe('jul. 2022 – jan. 2024')
  })
})

describe('paraWinAnsi (fonte padrão do PDF)', () => {
  it('mantém acentos e pontuação comum', () => {
    expect(paraWinAnsi('Ação – “ok” • … ç')).toBe('Ação – “ok” • … ç')
  })
  it('troca seta e tira o que a fonte não tem (emoji)', () => {
    expect(paraWinAnsi('A → B 😀 fim')).toBe('A -> B fim')
  })
  it('junta acento decomposto e troca tab por espaço', () => {
    expect(paraWinAnsi('Ação\tok')).toBe('Ação ok')
  })
})

describe('montarCvClassico', () => {
  it('segue a ordem: nome, contato, resumo, experiência, competências, formação, idiomas', () => {
    const blocos = montarCvClassico(cv)
    expect(blocos[0]).toEqual({ tipo: 'nome', texto: 'Ana Souza' })
    expect(blocos[1]).toEqual({ tipo: 'contato', texto: 'Curitiba · (41) 9999-0000 · ana@ex.com · linkedin.com/in/ana' })
    expect(blocos.filter((b) => b.tipo === 'secao').map((b) => b.texto)).toEqual([
      'RESUMO PROFISSIONAL',
      'EXPERIÊNCIA PROFISSIONAL',
      'COMPETÊNCIAS',
      'FORMAÇÃO ACADÊMICA',
      'IDIOMAS',
    ])
  })

  it('experiência: cargo e empresa com período, depois os bullets', () => {
    const blocos = montarCvClassico(cv)
    const i = blocos.findIndex((b) => b.tipo === 'item' && b.texto === 'Analytics Engineer — WAP')
    expect(blocos[i]).toEqual({ tipo: 'item', texto: 'Analytics Engineer — WAP', direita: 'mai. 2025 – atual' })
    expect(blocos[i + 1]).toEqual({ tipo: 'bullet', texto: 'Modelei 157 tabelas' })
    expect(blocos[i + 2]).toEqual({ tipo: 'bullet', texto: 'Migrei 52% dos relatórios' })
  })

  it('formação com conclusão e competências numa linha', () => {
    const blocos = montarCvClassico(cv)
    expect(blocos).toContainEqual({ tipo: 'item', texto: 'Tecnólogo em ADS — UNINTER', direita: 'abr. 2024' })
    expect(blocos).toContainEqual({ tipo: 'paragrafo', texto: 'Python • SQL • PySpark' })
  })

  it('título, links, projetos e cursos entram no PDF (spec 0018)', () => {
    const blocos = montarCvClassico({
      ...cv,
      titulo: 'Engenheira de Dados',
      contato: { ...cv.contato, github: 'https://www.github.com/ana/', portfolio: 'https://ana.dev' },
      projetos: [{ nome: 'Validador', link: 'https://github.com/ana/validador', bullets: ['Criei em Python'] }],
      cursos: [{ nome: 'Fundamentos', instituicao: 'Academia', conclusao: '2025-03' }],
    })
    expect(blocos[1]).toEqual({ tipo: 'titulo', texto: 'Engenheira de Dados' })
    expect(blocos[2].texto).toContain('github.com/ana · ana.dev')
    expect(blocos).toContainEqual({ tipo: 'item', texto: 'Validador', direita: '' })
    expect(blocos).toContainEqual({ tipo: 'paragrafo', texto: 'github.com/ana/validador' })
    expect(blocos).toContainEqual({ tipo: 'bullet', texto: 'Criei em Python' })
    expect(blocos).toContainEqual({ tipo: 'item', texto: 'Fundamentos — Academia', direita: 'mar. 2025' })
    expect(blocos.filter((b) => b.tipo === 'secao').map((b) => b.texto)).toEqual([
      'RESUMO PROFISSIONAL', 'EXPERIÊNCIA PROFISSIONAL', 'PROJETOS', 'COMPETÊNCIAS', 'FORMAÇÃO ACADÊMICA',
      'CURSOS E CERTIFICAÇÕES', 'IDIOMAS',
    ])
  })

  it('pula seções vazias e campos de contato vazios', () => {
    const blocos = montarCvClassico({
      ...cv,
      contato: { nome: 'Ana', email: 'a@b.c', telefone: '', local: '' },
      resumo: '  ',
      idiomas: [],
      formacao: [],
    })
    expect(blocos[1]).toEqual({ tipo: 'contato', texto: 'a@b.c' })
    expect(blocos.filter((b) => b.tipo === 'secao').map((b) => b.texto)).toEqual([
      'EXPERIÊNCIA PROFISSIONAL',
      'COMPETÊNCIAS',
    ])
  })
})

describe('nomeArquivoPdf', () => {
  it('usa nome e empresa, sem caracteres proibidos em arquivo', () => {
    expect(nomeArquivoPdf('Ana Souza', 'Empresa/Y: Ltda')).toBe('CV - Ana Souza - Empresa Y Ltda.pdf')
    expect(nomeArquivoPdf('Ana', '')).toBe('CV - Ana.pdf')
  })
})

it('marcador colado no item não duplica, e lista com vírgulas é separada (spec 0020)', () => {
  const blocos = montarCvClassico({
    ...cv,
    experiencias: [{ ...cv.experiencias[0], bullets: ['- Preparo aulas', '• - Conduzi 2 módulos', '-5% de custo'] }],
    habilidades: ['SQL, Python (pandas, numpy), CI/CD'],
  })
  expect(blocos.filter((b) => b.tipo === 'bullet').map((b) => b.texto)).toEqual(['Preparo aulas', 'Conduzi 2 módulos', '-5% de custo'])
  expect(blocos).toContainEqual({ tipo: 'paragrafo', texto: 'SQL • Python (pandas, numpy) • CI/CD' })
})
