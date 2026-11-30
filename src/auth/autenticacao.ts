import type { Session, SupabaseClient } from '@supabase/supabase-js'

/** Quem está logado, já no formato que o app usa (sem depender do Supabase). */
export type Usuario = { id: string; email: string | null; nome: string | null }

/** O que o app precisa de login. Nos testes entra uma versão falsa. */
export interface Autenticacao {
  sessaoAtual(): Promise<Usuario | null>
  /** Chama `cb` sempre que a pessoa entra ou sai. Devolve a função para parar de ouvir. */
  aoMudar(cb: (usuario: Usuario | null) => void): () => void
  entrarComGoogle(): Promise<void>
  sair(): Promise<void>
}

/** Só a parte do cliente Supabase que usamos. */
export type AuthSupabase = Pick<
  SupabaseClient['auth'],
  'getSession' | 'onAuthStateChange' | 'signInWithOAuth' | 'signOut'
>

export type ConfigSupabase = { url: string; chave: string }

/** Lê URL e chave pública do Supabase (valores do .env.local). */
export function lerConfigSupabase(env: Record<string, string | undefined>): ConfigSupabase {
  const url = env.VITE_SUPABASE_URL?.trim()
  const chave = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !chave) {
    throw new Error(
      'Configuração do Supabase faltando: preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no .env.local (no site publicado: variáveis de build do Cloudflare)',
    )
  }
  return { url, chave }
}

function paraUsuario(sessao: Session | null): Usuario | null {
  if (!sessao) return null
  const { id, email, user_metadata: meta } = sessao.user
  const nome = (meta?.full_name ?? meta?.name ?? null) as string | null
  return { id, email: email ?? null, nome }
}

/** Liga a interface `Autenticacao` ao Supabase Auth, com login só pelo Google. */
export function autenticacaoSupabase(auth: AuthSupabase, origem: string): Autenticacao {
  return {
    async sessaoAtual() {
      const { data, error } = await auth.getSession()
      if (error) throw error
      return paraUsuario(data.session)
    },
    aoMudar(cb) {
      const { data } = auth.onAuthStateChange((_evento, sessao) => cb(paraUsuario(sessao)))
      return () => data.subscription.unsubscribe()
    },
    async entrarComGoogle() {
      const { error } = await auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: origem },
      })
      if (error) throw error
    },
    async sair() {
      const { error } = await auth.signOut()
      if (error) throw error
    },
  }
}
