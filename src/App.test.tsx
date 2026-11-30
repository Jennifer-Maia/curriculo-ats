import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Autenticacao, Usuario } from './auth/autenticacao'
import type { ClienteIA } from './ia/cliente'
import type { RepositorioCv } from './dados/cv-base'
import type { RepositorioVagas } from './dados/vagas'

const usuaria: Usuario = { id: 'u-1', email: 'pessoa@exemplo.com', nome: 'Pessoa Teste' }

function authFalsa(inicial: Usuario | null, extra: Partial<Autenticacao> = {}) {
  let ouvinte: ((u: Usuario | null) => void) | undefined
  const auth: Autenticacao = {
    sessaoAtual: vi.fn().mockResolvedValue(inicial),
    aoMudar: vi.fn((cb) => {
      ouvinte = cb
      return () => {}
    }),
    entrarComGoogle: vi.fn().mockResolvedValue(undefined),
    sair: vi.fn().mockResolvedValue(undefined),
    ...extra,
  }
  return { auth, emitir: (u: Usuario | null) => ouvinte?.(u) }
}

const ia: ClienteIA = { chamar: vi.fn() }
const cvBase: RepositorioCv = { carregar: vi.fn().mockResolvedValue(null), salvar: vi.fn() }
const vagas: RepositorioVagas = { criar: vi.fn() }


describe('App', () => {
  it('sem login, mostra a tela Entrar com o botão do Google', async () => {
    const { auth } = authFalsa(null)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nova vaga' })).not.toBeInTheDocument()
  })

  it('clicar em Entrar com Google chama o login', async () => {
    const { auth } = authFalsa(null)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar com Google' }))
    expect(auth.entrarComGoogle).toHaveBeenCalled()
  })

  it('se o login falhar, mostra um aviso', async () => {
    const { auth } = authFalsa(null, {
      entrarComGoogle: vi.fn().mockRejectedValue(new Error('falhou')),
    })
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar com Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para entrar')
  })

  it('com login, mostra o Início com nome do app, Nova vaga e estado vazio', async () => {
    const { auth } = authFalsa(usuaria)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Currículo ATS' })).toBeInTheDocument()
    expect(screen.getByText('Nenhuma candidatura ainda.')).toBeInTheDocument()
    expect(screen.getByText(/Pessoa Teste/)).toBeInTheDocument()
  })

  it('Sair chama o logout e volta para Entrar', async () => {
    const { auth, emitir } = authFalsa(usuaria)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }))
    expect(auth.sair).toHaveBeenCalled()
    emitir(null)
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
  })

  it('ao voltar do Google, a mudança de sessão leva para o Início', async () => {
    const { auth, emitir } = authFalsa(null)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await screen.findByRole('button', { name: 'Entrar com Google' })
    emitir(usuaria)
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })
  it('do Início, abre Meu CV base e volta', async () => {
    const { auth } = authFalsa(usuaria)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Meu CV base' }))
    expect(await screen.findByRole('heading', { name: 'Meu CV base' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })
  it('do Início, abre Nova vaga e volta', async () => {
    const { auth } = authFalsa(usuaria)
    render(<App auth={auth} ia={ia} cvBase={cvBase} vagas={vagas} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Nova vaga' }))
    expect(await screen.findByLabelText('Texto da vaga')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Meu CV base' })).toBeInTheDocument()
  })
})
