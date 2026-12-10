// Função "buscar-sugestoes" (Supabase Edge Function, Deno): busca vagas novas na Sólides (spec 0008)
// e na Gupy (spec 0009), ao mesmo tempo, e depois na Joonow (spec 0010), que tira as vagas repetidas
// das outras duas. Uma fonte fora do ar não derruba as outras.
// Chamada pelo agendamento diário (header x-segredo-cron) ou pelo botão "Buscar agora" (pessoa logada).
// Sem IA. A lógica está em _shared/sugestoes-*.ts.
import { createClient } from '@supabase/supabase-js'
import { clienteMcp } from '../_shared/mcp.ts'
import { buscarNovasGupy, URL_MCP_GUPY } from '../_shared/sugestoes-gupy.ts'
import { buscarNovasJoonow, URL_MCP_JOONOW } from '../_shared/sugestoes-joonow.ts'
import {
  buscarEmTodas,
  buscarNovas,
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

/** Dependências de uma fonte: o MCP dela e o catálogo comum. */
const catalogo = (urlMcp: string) => ({
  mcp: clienteMcp(urlMcp),
  async idsConhecidos(ids: string[]) {
    if (ids.length === 0) return new Set<string>()
    const { data, error } = await admin.from('vagas_solides').select('solides_id').in('solides_id', ids)
    if (error) throw error
    return new Set((data ?? []).map((l) => l.solides_id as string))
  },
  async salvar(linhas: LinhaVagaSolides[]) {
    const { error } = await admin.from('vagas_solides').upsert(linhas, { onConflict: 'solides_id' })
    if (error) throw error
  },
})

/** Cargo e empresa das vagas de Sólides e Gupy dos últimos 60 dias (para a Joonow não repetir). */
async function vagasDeOutrasFontes() {
  const desde = new Date(Date.now() - 60 * 86_400_000).toISOString()
  const { data, error } = await admin
    .from('vagas_solides')
    .select('cargo, empresa')
    .neq('fonte', 'joonow')
    .gte('encontrada_em', desde)
    .limit(2000)
  if (error) throw error
  return (data ?? []) as { cargo: string; empresa: string }[]
}

Deno.serve(
  criarHandlerSugestoes({
    async autorizado(req) {
      if (SEGREDO_CRON.length >= 32 && req.headers.get('x-segredo-cron') === SEGREDO_CRON) return true
      const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
      if (!token) return false
      const { data, error } = await createClient(URL_SUPABASE, CHAVE_PUBLICA, opcoes).auth.getUser(token)
      return !error && !!data.user
    },
    buscar() {
      const solides = buscarNovas(catalogo(URL_MCP_SOLIDES))
      const gupy = buscarNovasGupy(catalogo(URL_MCP_GUPY))
      // A Joonow espera as outras gravarem, para comparar e não repetir vaga.
      const outrasTerminaram = Promise.allSettled([solides, gupy])
      return buscarEmTodas({
        solides: () => solides,
        gupy: () => gupy,
        joonow: async () => {
          await outrasTerminaram
          return buscarNovasJoonow({ ...catalogo(URL_MCP_JOONOW), vagasDeOutrasFontes })
        },
      })
    },
  }),
)
