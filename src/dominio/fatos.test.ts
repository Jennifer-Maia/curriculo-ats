import { describe, expect, it } from 'vitest'
import { faltasSemFatos, fatosParaIA, lacunasDaVaga, perguntasNovas, textoDosFatos, type Fato, type PerguntaVaga } from './fatos'
import { prepararSugestoes } from './adaptar'
import type { Cv } from './tipos'

const fato = (f: Partial<Fato>): Fato => ({
  assunto: 'Airflow',
  requisito: 'Airflow',
  pergunta: 'Já usou Airflow?',
  resposta: '',
  nivel: 'sim',
  experiencia: null,
  ...f,
})

const pergunta = (assunto: string): PerguntaVaga => ({
  assunto,
  requisito: assunto,
  tipo: 'experiencia',
  pergunta: `Já usou ${assunto}?`,
  exemplo: '',
  experiencia: -1,
})

describe('fatos da pessoa (spec 0015)', () => {
  it('texto dos fatos: só "sim" e "pouco", com assunto e resposta', () => {
    const t = textoDosFatos([
      fato({ resposta: 'Orquestrei 40 DAGs na Empresa X' }),
      fato({ assunto: 'dbt', requisito: 'dbt', nivel: 'pouco', resposta: 'curso' }),
      fato({ assunto: 'Kafka', requisito: 'Kafka', nivel: 'nao', resposta: 'nunca usei Kafka' }),
    ])
    expect(t).toContain('Orquestrei 40 DAGs')
    expect(t).toContain('dbt')
    expect(t).not.toContain('Kafka')
  })

  it('faltas: tira o requisito confirmado (sim/pouco), mantém o negado', () => {
    const fatos = [fato({}), fato({ assunto: 'Kafka', requisito: 'Kafka', nivel: 'nao' })]
    expect(faltasSemFatos(['airflow', 'Kafka', 'Scala'], fatos)).toEqual(['Kafka', 'Scala'])
  })

  it('perguntas sobre assunto já respondido (qualquer nível) não voltam', () => {
    const fatos = [fato({}), fato({ assunto: 'Kafka', requisito: 'Kafka', nivel: 'nao' })]
    expect(perguntasNovas([pergunta('airflow'), pergunta('Kafka'), pergunta('Scala')], fatos).map((p) => p.assunto)).toEqual(['Scala'])
  })

  it('para a IA: assunto, nível, resposta e experiência', () => {
    expect(fatosParaIA([fato({ resposta: 'DAGs', experiencia: 0 })])).toEqual([
      { assunto: 'Airflow', nivel: 'sim', resposta: 'DAGs', experiencia: 0 },
    ])
  })

  it('lacunas: requisitos em falta/parciais e conquistas sem número', () => {
    const cv = {
      experiencias: [{ cargo: 'A', empresa: 'X', inicio: '2021-01', fim: null, bullets: ['Cargas com Python', 'Reduzi custo em 30%'] }],
    } as unknown as Cv
    const l = lacunasDaVaga(cv, [
      { requisito: 'Python', obrigatorio: true, status: 'comprovado', trechos: [] },
      { requisito: 'Airflow', obrigatorio: true, status: 'falta', trechos: [] },
      { requisito: 'dbt', obrigatorio: false, status: 'parcial', trechos: [] },
    ])
    expect(l.requisitos).toEqual([
      { requisito: 'Airflow', obrigatorio: true, status: 'falta' },
      { requisito: 'dbt', obrigatorio: false, status: 'parcial' },
    ])
    expect(l.semNumero).toEqual([{ experiencia: 0, bullet: 0, texto: 'Cargas com Python' }])
  })

  it('"nunca inventar" aceita o que está na resposta; negado continua bloqueando', () => {
    const cv: Cv = {
      contato: { nome: 'Ana', email: '', telefone: '', local: '' },
      resumo: 'Analista de dados.',
      experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-01', fim: null, bullets: ['Cargas com Python'] }],
      formacao: [],
      habilidades: ['SQL'],
    }
    const fonte = textoDosFatos([
      fato({ resposta: 'Orquestrei 40 DAGs no Airflow' }),
      fato({ assunto: 'Kafka', requisito: 'Kafka', nivel: 'nao', resposta: '' }),
    ])
    const [ok, bloqueada] = prepararSugestoes(cv, fonte, [
      { alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 }, depois: 'Cargas com Python orquestradas em 40 DAGs no Airflow', motivo: '', ganho: 0 },
      { alvo: { tipo: 'resumo' }, depois: 'Analista de dados com Kafka.', motivo: '', ganho: 0 },
    ])
    expect(ok.estado).toBe('pendente')
    expect(bloqueada.estado).toBe('bloqueada')
  })
})
