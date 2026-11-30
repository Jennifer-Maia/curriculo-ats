import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Preferencias from './Preferencias'
import type { RepositorioPreferencias } from '../dados/preferencias'
import { PREFERENCIAS_VAZIAS } from '../dominio/preferencias'

function repo(salvas = PREFERENCIAS_VAZIAS): RepositorioPreferencias {
  return { carregar: vi.fn().mockResolvedValue(salvas), salvar: vi.fn().mockResolvedValue(undefined) }
}

describe('Tela Preferências', () => {
  it('preenche e salva áreas, modelos, salário e locais', async () => {
    const r = repo()
    render(<Preferencias repo={r} />)
    await userEvent.type(await screen.findByLabelText(/Áreas-alvo/), 'Engenharia de Dados, Analytics')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Remoto' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Híbrido' }))
    await userEvent.type(screen.getByLabelText(/Salário mínimo/), '8000')
    await userEvent.type(screen.getByLabelText(/Locais/), 'Curitiba')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(r.salvar).toHaveBeenCalledWith({
      areasAlvo: ['Engenharia de Dados', 'Analytics'],
      modelos: ['remoto', 'hibrido'],
      salarioMin: 8000,
      salarioMax: null,
      locais: ['Curitiba'],
    })
    expect(await screen.findByText('Salvo ✓')).toBeInTheDocument()
  })

  it('abre com o que já estava salvo', async () => {
    render(
      <Preferencias
        repo={repo({ areasAlvo: ['Dados'], modelos: ['presencial'], salarioMin: null, salarioMax: 12000, locais: [] })}
      />,
    )
    expect(await screen.findByLabelText(/Áreas-alvo/)).toHaveValue('Dados')
    expect(screen.getByRole('checkbox', { name: 'Presencial' })).toBeChecked()
    expect(screen.getByLabelText(/Salário máximo/)).toHaveValue('12000')
  })

  it('salário mínimo maior que o máximo não salva', async () => {
    const r = repo()
    render(<Preferencias repo={r} />)
    await userEvent.type(await screen.findByLabelText(/Salário mínimo/), '9000')
    await userEvent.type(screen.getByLabelText(/Salário máximo/), '5000')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(r.salvar).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(/mínimo/)
  })
})
