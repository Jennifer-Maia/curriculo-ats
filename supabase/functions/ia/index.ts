// Função "ia" (Supabase Edge Function, Deno). Só liga as peças reais; a lógica está em _shared/.
// Segredos (Supabase → Edge Functions → Secrets):
//   IA_PROVEDOR = gemini (padrão) ou claude
//   GEMINI_API_KEY (se gemini) ou ANTHROPIC_API_KEY (se claude)
//   OPENROUTER_API_KEY (opcional): liga a reserva grátis. OPENROUTER_MODELOS troca a lista (só ":free").
//   IA_PROVEDOR = openrouter usa só a reserva (para testar).
//   Opcionais: IA_MODELO (padrão por provedor), IA_MODELOS_RESERVA (Gemini; padrão gemini-3.1-flash-lite),
//   IA_LIMITE_DIARIO (padrão 50).
import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenAI } from '@google/genai'
import { createClient } from '@supabase/supabase-js'
import { ACOES } from '../_shared/registro.ts'
import { criarHandler } from '../_shared/handler.ts'
import { provedorClaude } from '../_shared/claude.ts'
import { provedorGemini } from '../_shared/gemini.ts'
import { comReserva, MODELOS_GRATIS, provedorOpenRouter, TEMPO_PRINCIPAL_MS } from '../_shared/openrouter.ts'
import type { Provedor } from '../_shared/provedor.ts'

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const LIMITE = Number(Deno.env.get('IA_LIMITE_DIARIO') ?? '50')

function escolherProvedor(): Provedor {
  const modelo = Deno.env.get('IA_MODELO')
  if (Deno.env.get('IA_PROVEDOR') === 'claude') {
    return provedorClaude(new Anthropic(), modelo ?? 'claude-opus-5-5')
  }
  // Principal + reservas (separados por vírgula). Reserva só entra se o principal estiver sobrecarregado.
  const reservas = (Deno.env.get('IA_MODELOS_RESERVA') ?? 'gemini-3.1-flash-lite')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean)
  const cliente = new GoogleGenAI({ apiKey: Deno.env.get('GEMINI_API_KEY') })
  const modelos = [modelo ?? 'gemini-3.8-flash', ...reservas]
  const paciente = provedorGemini(cliente, modelos)
  const chave = Deno.env.get('OPENROUTER_API_KEY')?.trim()
  if (!chave) return paciente
  const lista = Deno.env.get('OPENROUTER_MODELOS')?.split(',').map((m) => m.trim()).filter(Boolean) ?? MODELOS_GRATIS
  const gratis = provedorOpenRouter(chave, lista)
  if (Deno.env.get('IA_PROVEDOR') === 'openrouter') return gratis
  return comReserva(provedorGemini(cliente, modelos, { voltas: 1, tempoMs: TEMPO_PRINCIPAL_MS }), paciente, gratis)
}

const provedor = escolherProvedor()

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
