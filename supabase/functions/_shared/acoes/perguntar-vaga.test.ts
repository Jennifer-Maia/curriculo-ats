import { describe, expect, it } from 'vitest'
import { perguntarVaga } from './perguntar-vaga.ts'
import { ACOES } from '../registro.ts'

const entrada = {
  cv: {
    contato: { nome: 'Ana', email: '', telefone: '', local: '' },
    resumo: 'Analista de dados.',
    experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Cargas com Python'] }],
    formacao: [],
    habilidades: ['SQL'],
  },
  vaga: { cargo: 'Engenheira de Dados', obrigatorios: ['Airflow'], desejaveis: ['dbt'], palavrasChave: ['pipelines'] },
  lacunas: {
    requisitos: [{ requisito: 'Airflow', obrigatorio: true, status: 'falta' as const }],
    semNumero: [{ experiencia: 0, bullet: 0, texto: 'Cargas com Python' }],
  },
  jaRespondidos: ['Kafka'],
}

describe('ação perguntar-vaga (spec 0015)', () => {
  it('está registrada e não usa a IA reserva (tem dados do CV)', () => {
    expect(ACOES['perguntar-vaga']).toBe(perguntarVaga)
    expect(perguntarVaga.podeReserva).toBeUndefined()
  })

  it('entrada: CV, vaga, lacunas e assuntos já respondidos', () => {
    expect(perguntarVaga.entrada.safeParse(entrada).success).toBe(true)
  })

  it('saída: até 8 perguntas com assunto, tipo, pergunta e exemplo', () => {
    const p = { assunto: 'Airflow', requisito: 'Airflow', tipo: 'experiencia', pergunta: 'Já orquestrou cargas?', exemplo: 'Ex.: onde, o quê', experiencia: -1 }
    expect(perguntarVaga.saida.parse({ perguntas: [p] })).toEqual({ perguntas: [p] })
    expect(perguntarVaga.saida.safeParse({ perguntas: Array(9).fill(p) }).success).toBe(false)
  })

  it('pedido: lista lacunas, conquistas sem número e o já respondido; proíbe sugerir respostas', () => {
    const p = perguntarVaga.montar(entrada)
    expect(p.mensagem).toContain('Airflow (obrigatório, falta)')
    expect(p.mensagem).toContain('[exp 0, bullet 0] Cargas com Python')
    expect(p.mensagem).toContain('Kafka')
    expect(p.sistema).toMatch(/não sugira respostas/i)
    expect(p.sistema).toMatch(/uma coisa por pergunta/i)
  })
})
