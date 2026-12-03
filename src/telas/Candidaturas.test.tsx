import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Candidaturas from './Candidaturas'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { Candidatura } from '../dominio/candidaturas'

const lista: Candidatura[] = [
  { id: 'c1', idVaga: 'v1', idVersao: 'ver1', cargo: 'Engenheira de Dados', empresa: 'Y', data: '2026-11-30', status: 'candidatei', nota: 82 },
  { id: 'c2', idVaga: 'v2', idVersao: null, cargo: 'Analytics Engineer', empresa: 'Z', data: '2026-11-20', status: 'entrevista', nota: null },
]

function repo(): RepositorioCandidaturas {
  return {
    registrar: vi.fn(),
    listar: vi.fn().mockResolvedValue(lista),
    daVaga: vi.fn(),
    mudarStatus: vi.fn().mockResolvedValue(undefined),
    marcar: vi.fn(),
  }
}

describe('Tela Candidaturas', () => {
  it('lista com cargo, empresa, data, status e nota', async () => {
    render(<Candidaturas repo={repo()} />)
    const itens = await screen.findAllByRole('listitem')
    expect(itens).toHaveLength(2)
    expect(itens[0]).toHaveTextContent('Engenheira de Dados')
    expect(itens[0]).toHaveTextContent('Y')
    expect(itens[0]).toHaveTextContent('30/11/2026')
    expect(itens[0]).toHaveTextContent('Nota 82')
    expect(within(itens[0]).getByRole('combobox', { name: /Status/ })).toHaveValue('candidatei')
  })

  it('filtra por status', async () => {
    render(<Candidaturas repo={repo()} />)
    await screen.findAllByRole('listitem')
    await userEvent.click(screen.getByRole('button', { name: 'Entrevista (1)' }))
    const itens = screen.getAllByRole('listitem')
    expect(itens).toHaveLength(1)
    expect(itens[0]).toHaveTextContent('Analytics Engineer')
    await userEvent.click(screen.getByRole('button', { name: 'Todas (2)' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('muda o status e salva', async () => {
    const r = repo()
    render(<Candidaturas repo={r} />)
    const [primeiro] = await screen.findAllByRole('listitem')
    await userEvent.selectOptions(within(primeiro).getByRole('combobox', { name: /Status/ }), 'em_processo')
    expect(r.mudarStatus).toHaveBeenCalledWith('c1', 'em_processo')
    expect(screen.getByRole('button', { name: 'Em processo (1)' })).toBeInTheDocument()
  })

  it('abre a vaga ao tocar no cargo', async () => {
    const aoAbrirVaga = vi.fn()
    render(<Candidaturas repo={repo()} aoAbrirVaga={aoAbrirVaga} />)
    await userEvent.click(await screen.findByRole('button', { name: /Analytics Engineer/ }))
    expect(aoAbrirVaga).toHaveBeenCalledWith('v2')
  })

  it('sem candidaturas, explica como registrar', async () => {
    const r = repo()
    r.listar = vi.fn().mockResolvedValue([])
    render(<Candidaturas repo={r} />)
    expect(await screen.findByText(/Nenhuma candidatura ainda/)).toBeInTheDocument()
  })
})
