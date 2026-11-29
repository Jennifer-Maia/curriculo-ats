import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('mostra o nome do app e o botão de nova vaga', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Currículo ATS' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })

  it('mostra estado vazio quando não há candidaturas', () => {
    render(<App />)
    expect(screen.getByText('Nenhuma candidatura ainda.')).toBeInTheDocument()
  })
})
