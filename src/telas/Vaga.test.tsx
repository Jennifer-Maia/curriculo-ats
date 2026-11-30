import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Vaga from './Vaga'
import type { ClienteIA } from '../ia/cliente'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { Cv } from '../dominio/tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: '',
  experiencias: [
    { cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Criei painéis em Power BI'] },
  ],
  formacao: [],
  habilidades: ['SQL'],
}

const vaga: VagaSalva = {
  id: 'v1',
  criadoEm: '2026-11-30T10:00:00Z',
  cargo: 'Analista de Dados',
  empresa: 'Empresa Y',
  modelo: 'remoto',
  obrigatorios: ['Power BI', 'Spark'],
  desejaveis: [],
  palavrasChave: [],
  valores: [],
  texto: 'texto da vaga',
  link: '',
}

function servicos(opcoes: { semCv?: boolean } = {}) {
  const ia: ClienteIA = {
    chamar: vi.fn().mockResolvedValue({
      ligacoes: [
        { indice: 0, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Criei painéis em Power BI' }] },
        { indice: 1, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Usei Spark todo dia' }] },
      ],
    }),
  }
  const repoVagas = { obter: vi.fn().mockResolvedValue(vaga) } as unknown as RepositorioVagas
  const repoCv: RepositorioCv = {
    carregar: vi.fn().mockResolvedValue(opcoes.semCv ? null : { cv, textoOriginal: '', atualizadoEm: '' }),
    salvar: vi.fn(),
  }
  const repoEvidencias: RepositorioEvidencias = {
    carregar: vi.fn().mockResolvedValue([]),
    salvar: vi.fn().mockResolvedValue(undefined),
  }
  return { ia, repoVagas, repoCv, repoEvidencias }
}

describe('Tela Vaga', () => {
  it('mostra cargo e empresa da vaga', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    expect(await screen.findByRole('heading', { name: 'Analista de Dados' })).toBeInTheDocument()
    expect(screen.getByText(/Empresa Y/)).toBeInTheDocument()
  })

  it('comparar com o CV: mostra comprovado com trecho real e descarta trecho inventado', async () => {
    const s = servicos()
    render(<Vaga idVaga="v1" {...s} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Comparar com meu CV' }))

    expect(s.ia.chamar).toHaveBeenCalledWith('ligar-requisitos', {
      cv,
      requisitos: [
        { indice: 0, texto: 'Power BI', obrigatorio: true },
        { indice: 1, texto: 'Spark', obrigatorio: true },
      ],
    })
    const lista = await screen.findByRole('list', { name: 'Requisitos × experiência' })
    const itens = within(lista).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Power BI')
    expect(itens[0]).toHaveTextContent('Comprovado')
    expect(itens[0]).toHaveTextContent('Criei painéis em Power BI')
    expect(itens[1]).toHaveTextContent('Spark')
    expect(itens[1]).toHaveTextContent('Falta')
    expect(itens[1]).not.toHaveTextContent('Usei Spark')
    expect(s.repoEvidencias.salvar).toHaveBeenCalledWith('v1', expect.any(Array))
  })

  it('sem CV base, avisa e não deixa comparar', async () => {
    render(<Vaga idVaga="v1" {...servicos({ semCv: true })} />)
    expect(await screen.findByText(/Cadastre seu CV base/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Comparar com meu CV' })).not.toBeInTheDocument()
  })

  it('resultado salvo aparece direto ao abrir', async () => {
    const s = servicos()
    vi.mocked(s.repoEvidencias.carregar).mockResolvedValue([
      { requisito: 'Power BI', obrigatorio: true, status: 'parcial', trechos: [{ secao: 'experiencia', trecho: 'Criei painéis em Power BI' }] },
    ])
    render(<Vaga idVaga="v1" {...s} />)
    const lista = await screen.findByRole('list', { name: 'Requisitos × experiência' })
    expect(within(lista).getByText('Parcial')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comparar de novo' })).toBeInTheDocument()
  })
})
