// Função "buscar-sugestoes" (Supabase Edge Function, Deno): busca vagas novas na Sólides (spec 0008).
// Chamada pelo agendamento diário (header x-segredo-cron) ou pelo botão "Buscar agora" (pessoa logada).
// Sem IA. A lógica está em _shared/sugestoes-solides.ts.
import { createClient } from '@supabase/supabase-js'
import {
  buscarNovas,
  clienteMcp,
  criarHandlerSugestoes,
  URL_MCP_SOLIDES,
  type LinhaVagaSolides,
} from '../_shared/sugestoes-solides.ts'

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const SEGREDO_CRON = Deno.env.get('SEGREDO_CRON') ?? ''

const opcoes = { auth: { persistSession: false, autoRefreshToken: false } }
// O catálogo só é gravado por aqui (o app só lê).
const admin = createClient(URL_SUPABASE, CHAVE_SERVICO, opcoes)

Deno.serve(
  criarHandlerSugestoes({
    async autorizado(req) {
      if (SEGREDO_CRON.length >= 32 && req.headers.get('x-segredo-cron') === SEGREDO_CRON) return true
      const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
      if (!token) return false
      const { data, error } = await createClient(URL_SUPABASE, CHAVE_PUBLICA, opcoes).auth.getUser(token)
      return !error && !!data.user
    },
    buscar: () =>
      buscarNovas({
        mcp: clienteMcp(URL_MCP_SOLIDES),
        async idsConhecidos(ids) {
          if (ids.length === 0) return new Set()
          const { data, error } = await admin.from('vagas_solides').select('solides_id').in('solides_id', ids)
          if (error) throw error
          return new Set((data ?? []).map((l) => l.solides_id as string))
        },
        async salvar(linhas: LinhaVagaSolides[]) {
          const { error } = await admin.from('vagas_solides').upsert(linhas, { onConflict: 'solides_id' })
          if (error) throw error
        },
      }),
  }),
)
