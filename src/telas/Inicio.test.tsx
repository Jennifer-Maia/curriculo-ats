import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Inicio from './Inicio'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioVagas } from '../dados/vagas'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { Candidatura } from '../dominio/candidaturas'

const cand = (i: number, extra: Partial<Candidatura> = {}): Candidatura => ({
  id: `c${i}`,
  idVaga: `v${i}`,
  idVersao: null,
  cargo: `Cargo ${i}`,
  empresa: `Empresa ${i}`,
  data: '2026-11-30',
  status: 'candidatei',
  nota: null,
  ...extra,
})

function montar(lista: Candidatura[]) {
  const repoVagas = { listar: vi.fn().mockResolvedValue([]) } as unknown as RepositorioVagas
  const repoCandidaturas = { listar: vi.fn().mockResolvedValue(lista) } as unknown as RepositorioCandidaturas
  const props = {
    usuario: { id: 'u', email: 'a@b.c', nome: 'Ana' },
    repoVagas,
    repoCandidaturas,
    repoAvaliacoes: { vagasAnalisadas: vi.fn().mockResolvedValue([]) } as unknown as RepositorioAvaliacoes,
    aba: null,
    aoMudarAba: vi.fn(),
    aoSair: vi.fn(),
    aoAbrirCvBase: vi.fn(),
    aoAbrirCandidaturas: vi.fn(),
    aoAbrirPreferencias: vi.fn(),
    aoNovaVaga: vi.fn(),
    aoAbrirSugeridas: vi.fn(),
    aoAbrirVaga: vi.fn(),
  }
  render(<Inicio {...props} />)
  return props
}

describe('Início', () => {
  it('mostra as 5 candidaturas mais recentes com status e nota', async () => {
    montar([cand(1, { nota: 88, status: 'entrevista' }), ...[2, 3, 4, 5, 6].map((i) => cand(i))])
    const secao = await screen.findByRole('region', { name: 'Candidaturas recentes' })
    const itens = await within(secao).findAllByRole('listitem')
    expect(itens).toHaveLength(5)
    expect(itens[0]).toHaveTextContent('Cargo 1')
    expect(itens[0]).toHaveTextContent('Entrevista')
    expect(itens[0]).toHaveTextContent('Nota 88')
  })

  it('vaga só salva ou descartada não aparece como candidatura', async () => {
    montar([cand(1, { status: 'salva' }), cand(2, { status: 'desisti' })])
    expect(await screen.findByText(/Nenhuma candidatura ainda/)).toBeInTheDocument()
  })

  it('tocar numa candidatura abre a vaga; "Ver todas" abre a lista', async () => {
    const p = montar([cand(1)])
    await userEvent.click(await screen.findByRole('button', { name: /Cargo 1/ }))
    expect(p.aoAbrirVaga).toHaveBeenCalledWith('v1')
    await userEvent.click(screen.getByRole('button', { name: 'Ver todas' }))
    expect(p.aoAbrirCandidaturas).toHaveBeenCalled()
  })

  it('sem candidaturas, explica o próximo passo', async () => {
    montar([])
    expect(await screen.findByText(/Nenhuma candidatura ainda/)).toBeInTheDocument()
  })
})
