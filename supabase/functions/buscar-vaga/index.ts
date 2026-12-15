// Função "buscar-vaga" (Supabase Edge Function, Deno): busca a descrição de uma vaga pelo link
// (LinkedIn ou qualquer site público). Sem IA e sem segredos. A lógica está em _shared/buscar-vaga.ts
// (specs 0003 e 0013).
import { createClient } from '@supabase/supabase-js'
import { baixarSeguro, criarHandlerBuscarVaga } from '../_shared/buscar-vaga.ts'

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const MAXIMO_BYTES = 3_000_000

Deno.serve(
  criarHandlerBuscarVaga({
    async autenticar(req) {
      const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
      if (!token) return null
      const supabase = createClient(URL_SUPABASE, CHAVE_PUBLICA, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { data, error } = await supabase.auth.getUser(token)
      return error || !data.user ? null : data.user.id
    },
    baixar(url) {
      // Redirecionamentos seguidos à mão: cada endereço passa pela checagem de segurança.
      const requisitar = (endereco: string) =>
        fetch(endereco, {
          redirect: 'manual',
          signal: AbortSignal.timeout(10_000),
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
            'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
            Accept: 'text/html',
          },
        })
      return baixarSeguro(requisitar, url, MAXIMO_BYTES)
    },
  }),
)
