import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import PerguntasVaga from './PerguntasVaga'
import type { ClienteIA } from '../ia/cliente'
import type { RepositorioFatos } from '../dados/fatos'
import type { Fato, PerguntaVaga } from '../dominio/fatos'
import type { Cv, Vaga } from '../dominio/tipos'
import type { RequisitoConferido } from '../dominio/requisitos'

const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: 'Analista de dados.',
  experiencias: [{ cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Painéis para áreas'] }],
  formacao: [],
  habilidades: ['SQL'],
}
const vaga = { cargo: 'Engenheira de Dados', empresa: 'Y', modelo: null, obrigatorios: ['Airflow'], desejaveis: [], palavrasChave: ['dbt'], valores: [] } as Vaga
const evidencias: RequisitoConferido[] = [{ requisito: 'Airflow', obrigatorio: true, status: 'falta', trechos: [] }]

const p = (assunto: string, extra: Partial<PerguntaVaga> = {}): PerguntaVaga => ({
  assunto,
  requisito: assunto,
  tipo: 'experiencia',
  pergunta: `A vaga pede ${assunto}. Você já usou? Onde?`,
  exemplo: 'Ex.: onde usei, o que fiz, resultado',
  experiencia: -1,
  ...extra,
})

function montar(perguntas: PerguntaVaga[], fatos: Fato[] = []) {
  const ia: ClienteIA = { chamar: vi.fn().mockResolvedValue({ perguntas }) }
  const repoFatos: RepositorioFatos = {
    listar: vi.fn(),
    salvar: vi.fn(async (f: Fato) => ({ ...f, id: `f-${f.assunto}` })),
    excluir: vi.fn().mockResolvedValue(undefined),
  }
  const aoMudarFatos = vi.fn()
  render(
    <PerguntasVaga ia={ia} idVaga="v1" cv={cv} vaga={vaga} evidencias={evidencias} fatos={fatos} repoFatos={repoFatos} aoMudarFatos={aoMudarFatos} />,
  )
  return { ia, repoFatos, aoMudarFatos }
}

const comecar = () => userEvent.click(screen.getByRole('button', { name: 'Fazer perguntas sobre esta vaga' }))

describe('Perguntas desta vaga (spec 0015)', () => {
  it('pede perguntas à IA com as lacunas e o que já respondi, e mostra uma por vez', async () => {
    const jaTenho: Fato = { id: 'f0', assunto: 'Kafka', requisito: 'Kafka', pergunta: '', resposta: '', nivel: 'nao', experiencia: null }
    const { ia } = montar([p('Airflow'), p('Kafka'), p('dbt')], [jaTenho])
    await comecar()
    expect(ia.chamar).toHaveBeenCalledWith('perguntar-vaga', {
      cv,
      vaga: { cargo: 'Engenheira de Dados', obrigatorios: ['Airflow'], desejaveis: [], palavrasChave: ['dbt'] },
      lacunas: {
        requisitos: [{ requisito: 'Airflow', obrigatorio: true, status: 'falta' }],
        semNumero: [{ experiencia: 0, bullet: 0, texto: 'Painéis para áreas' }],
      },
      jaRespondidos: ['Kafka'],
    })
    expect(await screen.findByText('Pergunta 1 de 2')).toBeInTheDocument()
    expect(screen.getByText(/A vaga pede Airflow/)).toBeInTheDocument()
    expect(screen.queryByText(/A vaga pede Kafka/)).not.toBeInTheDocument()
  })

  it('responder salva o fato com a vaga e passa para a próxima', async () => {
    const { repoFatos, aoMudarFatos } = montar([p('Airflow'), p('dbt')])
    await comecar()
    await screen.findByText('Pergunta 1 de 2')
    const salvar = screen.getByRole('button', { name: 'Salvar e próxima' })
    expect(salvar).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: 'Sim, já fiz' }))
    await userEvent.type(screen.getByLabelText('Conte com suas palavras'), 'Orquestrei 40 DAGs na X')
    await userEvent.click(salvar)
    expect(repoFatos.salvar).toHaveBeenCalledWith(
      { assunto: 'Airflow', requisito: 'Airflow', pergunta: 'A vaga pede Airflow. Você já usou? Onde?', resposta: 'Orquestrei 40 DAGs na X', nivel: 'sim', experiencia: null },
      'v1',
    )
    expect(aoMudarFatos).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'f-Airflow', nivel: 'sim' })])
    expect(await screen.findByText('Pergunta 2 de 2')).toBeInTheDocument()
  })

  it('pular não salva; "Não tenho" salva como negado sem precisar escrever', async () => {
    const { repoFatos } = montar([p('Airflow'), p('dbt')])
    await comecar()
    await screen.findByText('Pergunta 1 de 2')
    await userEvent.click(screen.getByRole('button', { name: 'Pular' }))
    expect(repoFatos.salvar).not.toHaveBeenCalled()
    await screen.findByText('Pergunta 2 de 2')
    await userEvent.click(screen.getByRole('radio', { name: 'Não tenho' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar e próxima' }))
    expect(repoFatos.salvar).toHaveBeenCalledWith(expect.objectContaining({ assunto: 'dbt', nivel: 'nao', resposta: '' }), 'v1')
    expect(await screen.findByText(/Pronto/)).toBeInTheDocument()
  })

  it('pergunta de resultado já vem com "Sim" e precisa de texto', async () => {
    montar([p('Resultado dos painéis', { tipo: 'resultado', requisito: '', experiencia: 0 })])
    await comecar()
    await screen.findByText('Pergunta 1 de 1')
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    const salvar = screen.getByRole('button', { name: 'Salvar e próxima' })
    expect(salvar).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Conte com suas palavras'), '30 pessoas usavam')
    expect(salvar).toBeEnabled()
  })

  it('mostra os fatos salvos e deixa apagar', async () => {
    const f: Fato = { id: 'f1', assunto: 'Airflow', requisito: 'Airflow', pergunta: '', resposta: '40 DAGs', nivel: 'sim', experiencia: null }
    const { repoFatos, aoMudarFatos } = montar([], [f])
    await userEvent.click(screen.getByText('Seus fatos confirmados (1)'))
    await userEvent.click(screen.getByRole('button', { name: 'Apagar Airflow' }))
    expect(repoFatos.excluir).toHaveBeenCalledWith('f1')
    expect(aoMudarFatos).toHaveBeenCalledWith([])
  })

  it('nada novo para perguntar: avisa', async () => {
    montar([])
    await comecar()
    expect(await screen.findByText(/Nada novo para perguntar/)).toBeInTheDocument()
  })
})
