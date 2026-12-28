import { describe, expect, expectTypeOf, it } from 'vitest'
import type { Cv } from '../../../../src/dominio/tipos.ts'
import { esquemaCv, extrairCv } from './extrair-cv.ts'
import { ACOES } from '../registro.ts'

const cvValido = {
  contato: { nome: 'Ana Lima', email: 'ana@ex.com', telefone: '', local: 'Recife, PE', linkedin: '' },
  resumo: 'Analista de dados.',
  experiencias: [
    { cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Fiz painéis em Power BI'] },
  ],
  formacao: [{ curso: 'Estatística', instituicao: 'UFPE', conclusao: '2020' }],
  habilidades: ['SQL'],
  idiomas: ['Inglês avançado'],
  projetos: [{ nome: 'Validador', link: 'github.com/ana/validador', bullets: ['Criei em Python'] }],
  cursos: [{ nome: 'Fundamentos', instituicao: 'Academia', conclusao: '2025' }],
}

describe('ação extrair-cv', () => {
  it('está registrada na função', () => {
    expect(ACOES['extrair-cv']).toBe(extrairCv)
  })

  it('a saída tem o mesmo formato do Cv do app', () => {
    expectTypeOf<ReturnType<typeof extrairCv.saida.parse>>().toExtend<Cv>()
    expect(extrairCv.saida.parse(cvValido)).toEqual(cvValido)
  })

  it('importação exige projetos e cursos (spec 0018); CV antigo, sem eles, ainda vale como entrada', () => {
    const { projetos: _p, cursos: _c, ...antigo } = cvValido
    expect(extrairCv.saida.safeParse(antigo).success).toBe(false)
    expect(esquemaCv.safeParse(antigo).success).toBe(true)
  })

  it('recusa datas fora do formato AAAA-MM', () => {
    const ruim = { ...cvValido, experiencias: [{ ...cvValido.experiencias[0], inicio: 'mar/2021' }] }
    expect(extrairCv.saida.safeParse(ruim).success).toBe(false)
  })

  it('aceita texto de CV e recusa texto curto demais ou gigante', () => {
    expect(extrairCv.entrada.safeParse({ texto: 'a'.repeat(100) }).success).toBe(true)
    expect(extrairCv.entrada.safeParse({ texto: 'curto' }).success).toBe(false)
    expect(extrairCv.entrada.safeParse({ texto: 'a'.repeat(40_001) }).success).toBe(false)
  })

  it('o pedido leva o texto do CV e a regra de não inventar', () => {
    const p = extrairCv.montar({ texto: 'MEU CV AQUI '.repeat(10) })
    expect(p.mensagem).toContain('MEU CV AQUI')
    expect(p.sistema).toMatch(/não invente/i)
  })
})

it('importar CV nunca vai para a IA reserva (tem dados pessoais)', () => {
  expect(extrairCv.podeReserva).toBeUndefined()
})
