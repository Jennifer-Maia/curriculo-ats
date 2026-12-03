import { describe, expect, it } from 'vitest'
import { anonimizar, MARCA } from './anonimizar.ts'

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
