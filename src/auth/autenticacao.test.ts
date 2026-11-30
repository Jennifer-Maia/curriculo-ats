import { describe, expect, it, vi } from 'vitest'
import { autenticacaoSupabase, lerConfigSupabase, type AuthSupabase } from './autenticacao'

const sessao = {
  user: {
    id: 'u-1',
    email: 'pessoa@exemplo.com',
    user_metadata: { full_name: 'Pessoa Teste' },
  },
}

function clienteFalso(sobrescrever: Record<string, unknown> = {}): AuthSupabase {
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...sobrescrever,
  } as unknown as AuthSupabase
}

describe('lerConfigSupabase', () => {
  it('lê URL e chave pública', () => {
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: 'https://abc.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
      }),
    ).toEqual({ url: 'https://abc.supabase.co', chave: 'sb_publishable_x' })
  })

  it('explica o que falta quando a configuração não existe', () => {
    expect(() => lerConfigSupabase({})).toThrow(/VITE_SUPABASE_URL.*VITE_SUPABASE_PUBLISHABLE_KEY/)
  })
})

describe('autenticacaoSupabase', () => {
  it('sem sessão, devolve null', async () => {
    const auth = autenticacaoSupabase(clienteFalso(), 'http://localhost:5173')
    expect(await auth.sessaoAtual()).toBeNull()
  })

  it('com sessão, devolve o usuário com nome e e-mail', async () => {
    const cliente = clienteFalso({
      getSession: vi.fn().mockResolvedValue({ data: { session: sessao }, error: null }),
    })
    const auth = autenticacaoSupabase(cliente, 'http://localhost:5173')
    expect(await auth.sessaoAtual()).toEqual({
      id: 'u-1',
      email: 'pessoa@exemplo.com',
      nome: 'Pessoa Teste',
    })
  })

  it('entra com Google e volta para o próprio app', async () => {
    const cliente = clienteFalso()
    await autenticacaoSupabase(cliente, 'http://localhost:5173').entrarComGoogle()
    expect(cliente.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173' },
    })
  })

  it('falha ao entrar vira erro', async () => {
    const cliente = clienteFalso({
      signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: new Error('provider off') }),
    })
    await expect(
      autenticacaoSupabase(cliente, 'http://localhost:5173').entrarComGoogle(),
    ).rejects.toThrow('provider off')
  })

  it('avisa quando a sessão muda e permite parar de ouvir', () => {
    const unsubscribe = vi.fn()
    let ouvinte: ((evento: string, s: typeof sessao | null) => void) | undefined
    const cliente = clienteFalso({
      onAuthStateChange: vi.fn((cb) => {
        ouvinte = cb
        return { data: { subscription: { unsubscribe } } }
      }),
    })
    const recebidos: unknown[] = []
    const parar = autenticacaoSupabase(cliente, 'x').aoMudar((u) => recebidos.push(u))

    ouvinte?.('SIGNED_IN', sessao)
    ouvinte?.('SIGNED_OUT', null)
    parar()

    expect(recebidos).toEqual([
      { id: 'u-1', email: 'pessoa@exemplo.com', nome: 'Pessoa Teste' },
      null,
    ])
    expect(unsubscribe).toHaveBeenCalled()
  })

  it('sai da conta', async () => {
    const cliente = clienteFalso()
    await autenticacaoSupabase(cliente, 'x').sair()
    expect(cliente.signOut).toHaveBeenCalled()
  })
})
