import { describe, expect, it } from 'vitest'
import { anonimizar, MARCA } from './anonimizar.ts'
import { ACOES } from './registro.ts'

const entrada = {
  cv: {
    contato: { nome: 'Ána Souza da Silva', email: 'ana@ex.com', telefone: '(41) 99999-1234', local: 'Curitiba', linkedin: 'linkedin.com/in/anasouza' },
    resumo: 'Ana SOUZA, CPF 123.456.789-09, RG 12.345.678-9, nascida em 01/02/1990, ana@ex.com, +55 41 99999-1234, CEP 80000-123.',
    experiencias: [{ inicio: '2021-03', fim: null, bullets: ['Reduzi de 1.200.000 para 300 em 2021-2024', 'Veja github.com/Ana-Souza/projeto e https://ana.dev', 'Uso Git e GitHub da equipe'] }],
  },
  requisitos: [{ indice: 3, texto: 'SQL' }],
  resposta: 'me chamo Ana, zap 41999991234',
}

describe('anonimizar', () => {
  const a = anonimizar(entrada)
  const texto = JSON.stringify(a)

  it('tira nome (com ou sem acento), contato, documentos, nascimento e links', () => {
    for (const proibido of ['Ána', 'Ana', 'SOUZA', 'Souza', 'Silva', 'ana@', '99999', '41999991234', '123.456', '12.345.678', '01/02/1990', '80000-123', 'Curitiba', 'anasouza', 'github.com', 'ana.dev'])
      expect(texto).not.toContain(proibido)
  })

  it('mantém o que importa: números, datas do emprego e ferramentas', () => {
    expect(a.cv.experiencias[0].bullets[0]).toBe('Reduzi de 1.200.000 para 300 em 2021-2024')
    expect(a.cv.experiencias[0].bullets[2]).toBe('Uso Git e GitHub da equipe')
    expect(a.cv.experiencias[0].inicio).toBe('2021-03')
    expect(a.requisitos).toEqual([{ indice: 3, texto: 'SQL' }])
    expect(a.cv.contato.nome).toBe(MARCA)
  })

  it('não muda o original e funciona sem CV', () => {
    expect(entrada.cv.contato.nome).toBe('Ána Souza da Silva')
    expect(anonimizar({ texto: 'Vaga. Fale: rh@ex.com' }).texto).toBe(`Vaga. Fale: ${MARCA}`)
  })
})

describe('anonimizar: dados escritos de outro jeito', () => {
  const contato = { nome: 'Ana Souza', email: 'ana@ex.com', telefone: '(11) 98888-7777', local: 'São Paulo - SP, Brasil' }
  const limpar = (resumo: string) => anonimizar({ cv: { contato, resumo } }).cv.resumo

  it.each([
    ['CPF 123 456 789 00', '123 456'],
    ['CPF 12345678900', '123456'],
    ['nasci em 5/3/1990', '1990'],
    ['nasci em 05-03-90', '05-03'],
    ['nascimento 05.03.1990', '1990'],
    ['nascimento 1990-03-05', '1990'],
    ['nasci em 5 de março de 1990', 'março'],
    ['moro em São Paulo', 'Paulo'],
    ['moro em Sao Paulo', 'Paulo'],
    ['moro na Rua das Flores, 12', 'Flores'],
    ['moro na Av. Paulista 1000, ap 3', 'Paulista'],
    ['site ana.github.io/cv', 'github.io'],
    ['site anasouza.dev', 'souza'],
    ['site www.exemplo.com/eu', 'exemplo'],
    ['insta @anasouza_', 'souza'],
  ])('%s', (texto, proibido) => expect(limpar(texto)).not.toContain(proibido))

  it.each([
    'Python 3.11.10 e Spark 3.5.1',
    'Suporte 24/7/365 e 99,9% no ar',
    'Reduzi de 1.200.000 para 300 em 2021-2024',
    'De 03/2021 a 05/2023 no Brasil',
    'Usei @angular/core, Node.js e ASP.NET',
    'Rotina em Airflow com 200 300 linhas',
  ])('não mexe em: %s', (texto) => expect(limpar(texto)).toBe(texto))

  it.each([
    'Fale com a recrutadora Maria Silva, da empresa X',
    'Contato: Maria Silva',
    'Vaga publicada por Maria de Souza Silva',
    'Tech Recruiter: Maria Silva',
  ])('vaga, nome de recrutador: %s', (texto) => {
    const t = anonimizar({ texto }).texto
    expect(t).not.toMatch(/Maria|Silva/)
    expect(t).toContain(MARCA)
  })
})

describe('toda ação que pode usar a reserva envia o texto limpo', () => {
  const contato = { nome: 'Ana Souza', email: 'ana@ex.com', telefone: '(11) 98888-7777', local: 'Curitiba - PR' }
  const sujo = 'Ana Souza, ana@ex.com, (11) 98888-7777, CPF 123 456 789 00, Curitiba'
  const cv = {
    contato,
    resumo: sujo,
    experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: [sujo] }],
    formacao: [{ curso: sujo, instituicao: 'USP' }],
    habilidades: ['SQL', sujo],
    idiomas: [sujo],
  }
  const vaga = { cargo: 'Analista', obrigatorios: [sujo], desejaveis: [], palavrasChave: ['SQL'] }
  const entradas: Record<string, unknown> = {
    avaliar: { cv, vaga },
    'ligar-requisitos': { cv, requisitos: [{ indice: 0, texto: sujo, obrigatorio: true }] },
    sugerir: { cv, vaga, comprovados: [{ requisito: 'SQL', trechos: [sujo] }], faltas: [sujo] },
    'melhorar-cv': { cv, achados: [sujo] },
    'reescrever-com-resposta': { cv, antes: sujo, problema: sujo, pergunta: 'Qual?', resposta: sujo },
    'extrair-vaga': { texto: 'Vaga de dados. Contato: Ana Souza, ana@ex.com, (11) 98888-7777, CPF 123 456 789 00' },
  }

  it('a lista do teste cobre todas', () => {
    const permitidas = Object.keys(ACOES).filter((n) => ACOES[n].podeReserva)
    expect(Object.keys(entradas).sort()).toEqual(permitidas.sort())
  })

  it.each(Object.keys(entradas))('%s', (nome) => {
    const { mensagem } = ACOES[nome].montar(anonimizar(entradas[nome]))
    expect(mensagem).not.toMatch(/\bAna\b|Souza|@ex|98888|123 456/)
    if (nome !== 'extrair-vaga') expect(mensagem).not.toContain('Curitiba')
  })
})

it('links de projeto e do contato saem; a ferramenta GitHub fica (spec 0018)', () => {
  const a = anonimizar({
    cv: {
      contato: { nome: 'Ana Souza', github: 'GitHub', portfolio: 'https://meusite.xyz' },
      resumo: 'Uso GitHub. Veja meusite.xyz ou https://meusite.xyz',
      projetos: [{ nome: 'P', link: 'outrosite.xyz/p', bullets: [] }],
    },
  })
  expect(a.cv.resumo).toContain('Uso GitHub')
  expect(JSON.stringify(a)).not.toMatch(/https:|outrosite/)
})
