import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MinhasVagas from './MinhasVagas'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { RepositorioVagas } from '../dados/vagas'
import type { Candidatura, StatusCandidatura } from '../dominio/candidaturas'
import type { Grupo } from '../dominio/organizar'

const cand = (idVaga: string, status: StatusCandidatura): Candidatura => ({
  id: `c${idVaga}`, idVaga, idVersao: null, cargo: '', empresa: '', data: '2026-12-03', status, nota: null,
})

function montar() {
  const repoVagas = {
    listar: vi.fn().mockResolvedValue(
      ['nova', 'vista', 'fila', 'enviada', 'fora'].map((id) => ({ id, cargo: `Vaga ${id}`, empresa: 'E', criadoEm: '2026-12-01T10:00:00Z' })),
    ),
    excluir: vi.fn().mockResolvedValue(undefined),
  } as unknown as RepositorioVagas
  const repoCandidaturas = {
    listar: vi.fn().mockResolvedValue([cand('fila', 'salva'), cand('enviada', 'entrevista'), cand('fora', 'desisti')]),
    marcar: vi.fn(async (id: string, s: 'salva' | 'desisti') => cand(id, s)),
  } as unknown as RepositorioCandidaturas
  const repoAvaliacoes = { vagasAnalisadas: vi.fn().mockResolvedValue(['vista']) } as unknown as RepositorioAvaliacoes
  function Tela() {
    const [aba, setAba] = useState<Grupo | null>(null)
    return <MinhasVagas {...{ repoVagas, repoCandidaturas, repoAvaliacoes, aba }} aoMudarAba={setAba} aoAbrirVaga={vi.fn()} />
  }
  render(<Tela />)
  return { repoVagas, repoCandidaturas }
}

const abrir = async (nome: string) => userEvent.click(await screen.findByRole('button', { name: nome }))

describe('Minhas vagas', () => {
  it('separa em abas, e a enviada só aparece em Candidatei', async () => {
    montar()
    await abrir('Candidatei (1)')
    expect(screen.getByText('Vaga enviada')).toBeInTheDocument()
    await abrir('Analisar (1)')
    expect(screen.getByText('Vaga nova')).toBeInTheDocument()
    expect(screen.queryByText('Vaga enviada')).not.toBeInTheDocument()
  })

  it('"Não dá match" manda para Descartadas; "Recuperar" manda para a fila', async () => {
    const s = montar()
    await abrir('Decidir (1)')
    await userEvent.click(screen.getByRole('button', { name: 'Não dá match' }))
    expect(s.repoCandidaturas.marcar).toHaveBeenCalledWith('vista', 'desisti')
    await abrir('Descartadas (2)')
    await userEvent.click(screen.getAllByRole('button', { name: 'Recuperar' })[0])
    expect(await screen.findByRole('button', { name: 'Para candidatar (2)' })).toBeInTheDocument()
  })

  it('excluir só depois de confirmar', async () => {
    const s = montar()
    await abrir('Descartadas (1)')
    await userEvent.click(screen.getByRole('button', { name: 'Excluir de vez' }))
    expect(s.repoVagas.excluir).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sim, excluir' }))
    expect(s.repoVagas.excluir).toHaveBeenCalledWith('fora')
    expect(await screen.findByRole('button', { name: 'Descartadas (0)' })).toBeInTheDocument()
  })

  it('se não der para mover, avisa e a vaga fica', async () => {
    const s = montar()
    vi.mocked(s.repoCandidaturas.marcar).mockRejectedValue(new Error('x'))
    await abrir('Decidir (1)')
    await userEvent.click(screen.getByRole('button', { name: 'Não dá match' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para mover')
    expect(screen.getByText('Vaga vista')).toBeInTheDocument()
  })
})
