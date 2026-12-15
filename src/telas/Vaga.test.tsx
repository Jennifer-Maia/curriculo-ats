import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RepositorioPreferencias } from '../dados/preferencias'
import { PREFERENCIAS_VAZIAS, type Preferencias } from '../dominio/preferencias'
import { describe, expect, it, vi } from 'vitest'
import Vaga from './Vaga'
import type { ClienteIA } from '../ia/cliente'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { AvaliacaoIA, Cv } from '../dominio/tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'ana@ex.com', telefone: '1', local: 'SP' },
  resumo: 'Analista de dados.',
  experiencias: [
    { cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Criei painéis em Power BI'] },
  ],
  formacao: [{ curso: 'SI', instituicao: 'USP' }],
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
  palavrasChave: ['SQL', 'dbt'],
  valores: [],
  texto: 'texto da vaga',
  link: '',
}

const avaliacaoIA: AvaliacaoIA = {
  nota: 70,
  resumo: 'Aderência razoável.',
  achados: [{ severidade: 'media', secao: 'resumo', mensagem: 'Resumo genérico demais', trecho: 'Analista de dados.' }],
}

function servicos(opcoes: { semCv?: boolean; prefs?: Preferencias } = {}) {
  const ia: ClienteIA = {
    chamar: vi.fn(async (acao: string) => {
      if (acao === 'avaliar') return avaliacaoIA
      return {
        ligacoes: [
          { indice: 0, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Criei painéis em Power BI' }] },
          { indice: 1, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Usei Spark todo dia' }] },
        ],
      }
    }) as ClienteIA['chamar'],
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
  const repoAvaliacoes: RepositorioAvaliacoes = {
    vagasAnalisadas: vi.fn(),
    carregar: vi.fn().mockResolvedValue(null),
    salvar: vi.fn().mockResolvedValue(undefined),
  }
  const repoCandidaturas = {
    daVaga: vi.fn().mockResolvedValue(null),
    marcar: vi.fn(async (idVaga: string, status: 'salva' | 'desisti') => ({
      id: 'c', idVaga, idVersao: null, cargo: '', empresa: '', data: '2026-12-03', status, nota: null,
    })),
  } as unknown as RepositorioCandidaturas
  const repoPreferencias: RepositorioPreferencias = {
    carregar: vi.fn().mockResolvedValue(opcoes.prefs ?? PREFERENCIAS_VAZIAS),
    salvar: vi.fn(),
  }
  return { ia, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoPreferencias, repoCandidaturas }
}

describe('Tela Vaga', () => {
  it('mostra cargo e empresa da vaga', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    expect(await screen.findByRole('heading', { name: 'Analista de Dados' })).toBeInTheDocument()
    expect(screen.getByText(/Empresa Y/)).toBeInTheDocument()
  })

  it('decidir: quero me candidatar, ou não dá match', async () => {
    const s = servicos()
    render(<Vaga idVaga="v1" {...s} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Quero me candidatar' }))
    expect(s.repoCandidaturas.marcar).toHaveBeenCalledWith('v1', 'salva')
    expect(await screen.findByText(/Está em "Para candidatar"/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Não dá match' }))
    expect(await screen.findByText(/Está em "Descartadas"/)).toBeInTheDocument()
  })

  it('analisar: chama a IA duas vezes e salva requisitos e avaliação', async () => {
    const s = servicos()
    render(<Vaga idVaga="v1" {...s} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Analisar meu CV para esta vaga' }))
    expect(s.ia.chamar).toHaveBeenCalledWith('ligar-requisitos', {
      cv,
      requisitos: [
        { indice: 0, texto: 'Power BI', obrigatorio: true },
        { indice: 1, texto: 'Spark', obrigatorio: true },
      ],
    })
    expect(s.ia.chamar).toHaveBeenCalledWith('avaliar', {
      cv,
      vaga: { cargo: 'Analista de Dados', obrigatorios: ['Power BI', 'Spark'], desejaveis: [], palavrasChave: ['SQL', 'dbt'] },
    })
    await screen.findByRole('region', { name: 'Nota ATS' })
    expect(s.repoEvidencias.salvar).toHaveBeenCalledWith('v1', expect.any(Array))
    expect(s.repoAvaliacoes.salvar).toHaveBeenCalledWith('v1', avaliacaoIA)
  })

  it('mostra nota final com decomposição, palavras-chave e pontos por seção', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Analisar meu CV para esta vaga' }))
    const nota = await screen.findByRole('region', { name: 'Nota ATS' })
    expect(within(nota).getByText(/Regras/)).toBeInTheDocument()
    expect(within(nota).getByText(/IA/)).toBeInTheDocument()
    const palavras = screen.getByRole('region', { name: 'Palavras-chave' })
    expect(within(palavras).getByText('SQL')).toBeInTheDocument()
    expect(within(palavras).getByText('dbt')).toBeInTheDocument()
    const pontos = screen.getByRole('region', { name: 'Pontos de melhoria' })
    expect(within(pontos).getByText('Resumo genérico demais')).toBeInTheDocument()
  })

  it('requisito com trecho inventado aparece como Falta', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Analisar meu CV para esta vaga' }))
    const lista = await screen.findByRole('list', { name: 'Requisitos × experiência' })
    const itens = within(lista).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Comprovado')
    expect(itens[1]).toHaveTextContent('Falta')
    expect(itens[1]).not.toHaveTextContent('Usei Spark')
  })

  it('sem CV base, avisa e não deixa analisar', async () => {
    render(<Vaga idVaga="v1" {...servicos({ semCv: true })} />)
    expect(await screen.findByText(/Cadastre seu CV base/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Analisar meu CV para esta vaga' })).not.toBeInTheDocument()
  })

  it('análise salva aparece direto ao abrir', async () => {
    const s = servicos()
    vi.mocked(s.repoEvidencias.carregar).mockResolvedValue([
      { requisito: 'Power BI', obrigatorio: true, status: 'parcial', trechos: [{ secao: 'experiencia', trecho: 'Criei painéis em Power BI' }] },
    ])
    vi.mocked(s.repoAvaliacoes.carregar).mockResolvedValue(avaliacaoIA)
    render(<Vaga idVaga="v1" {...s} />)
    expect(await screen.findByRole('region', { name: 'Nota ATS' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Analisar de novo' })).toBeInTheDocument()
  })

  it('depois da análise, diz se vale a pena se candidatar (spec 0014)', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Analisar meu CV para esta vaga' }))
    const veredito = await screen.findByLabelText('Vale a pena se candidatar?')
    expect(veredito).toHaveTextContent(/Candidate-se já|Vale a pena se candidatar|Dá para tentar|Chance baixa/)
    expect(veredito).toHaveTextContent(/\d+ de 2 requisitos obrigatórios|75|ATS/)
  })

  it('depois da análise, oferece adaptar o CV', async () => {
    const aoAdaptar = vi.fn()
    render(<Vaga idVaga="v1" {...servicos()} aoAdaptar={aoAdaptar} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Analisar meu CV para esta vaga' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Adaptar meu CV para esta vaga' }))
    expect(aoAdaptar).toHaveBeenCalled()
  })

  it('mostra se a vaga combina com minhas preferências', async () => {
    const prefs: Preferencias = { areasAlvo: ['Dados'], modelos: ['hibrido'], salarioMin: null, salarioMax: null, locais: [] }
    render(<Vaga idVaga="v1" {...servicos({ prefs })} />)
    const secao = await screen.findByRole('region', { name: /Combina com você/ })
    expect(secao).toHaveTextContent('1 de 2')
    expect(secao).toHaveTextContent('Remoto')
    expect(secao).toHaveTextContent('Dados')
  })

  it('sem preferências salvas, não mostra a seção', async () => {
    render(<Vaga idVaga="v1" {...servicos()} />)
    await screen.findByRole('heading', { name: 'Analista de Dados' })
    expect(screen.queryByRole('region', { name: /Combina com você/ })).not.toBeInTheDocument()
  })
})
