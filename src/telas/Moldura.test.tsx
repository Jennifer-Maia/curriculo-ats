import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Moldura from './Moldura'

describe('Moldura (spec 0016)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.tema
  })

  it('navegação marca a tela atual e leva às telas certas', async () => {
    const aoIr = vi.fn()
    render(
      <Moldura atual="candidaturas" aoIr={aoIr}>
        <p>conteúdo</p>
      </Moldura>,
    )
    expect(screen.getByText('conteúdo')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(nav).getByRole('button', { name: 'Candidaturas' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: 'Início' })).not.toHaveAttribute('aria-current')
    for (const [nome, destino] of [
      ['Início', 'inicio'],
      ['Sugeridas', 'sugeridas'],
      ['Adicionar vaga', 'nova-vaga'],
      ['Meu CV', 'cv-base'],
    ] as const) {
      await userEvent.click(within(nav).getByRole('button', { name: nome }))
      expect(aoIr).toHaveBeenLastCalledWith(destino)
    }
  })

  it('"Melhorar CV" marca Meu CV como atual', () => {
    render(<Moldura atual="melhorar" aoIr={vi.fn()}>x</Moldura>)
    expect(screen.getByRole('button', { name: 'Meu CV' })).toHaveAttribute('aria-current', 'page')
  })

  it('botão de tema gira e salva a escolha', async () => {
    render(<Moldura atual="inicio" aoIr={vi.fn()}>x</Moldura>)
    const botao = screen.getByRole('button', { name: /Tema: seguir o sistema/ })
    await userEvent.click(botao)
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(localStorage.getItem('tema')).toBe('claro')
    await userEvent.click(screen.getByRole('button', { name: /Tema: escuro|Tema: claro/ }))
    expect(document.documentElement.dataset.tema).toBe('escuro')
  })
})
