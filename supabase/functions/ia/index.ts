// Função "ia" (Supabase Edge Function, Deno). Só liga as peças reais; a lógica está em _shared/.
// Segredo obrigatório (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY.
// Opcionais: IA_MODELO (padrão claude-opus-5-5), IA_LIMITE_DIARIO (padrão 50).
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { ACOES } from '../_shared/registro.ts'
import { criarHandler } from '../_shared/handler.ts'
import { provedorClaude } from '../_shared/claude.ts'

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const MODELO = Deno.env.get('IA_MODELO') ?? 'claude-opus-5-5'
const LIMITE = Number(Deno.env.get('IA_LIMITE_DIARIO') ?? '50')

const provedor = provedorClaude(new Anthropic(), MODELO)

/** Cliente Supabase agindo como quem fez o pedido (o RLS vale normalmente). */
function supabaseDoPedido(req: Request) {
  return createClient(URL_SUPABASE, CHAVE_PUBLICA, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

Deno.serve(
  criarHandler({
    async autenticar(req) {
      const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
      if (!token) return null
      const { data, error } = await supabaseDoPedido(req).auth.getUser(token)
      return error || !data.user ? null : data.user.id
    },
    async registrarUso(req) {
      const { data, error } = await supabaseDoPedido(req).rpc('registrar_uso_ia', { p_limite: LIMITE })
      if (error) throw error
      return data === true
    },
    provedor,
    acoes: ACOES,
  }),
)
