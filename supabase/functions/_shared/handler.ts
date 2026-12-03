import type { Acoes } from './acoes.ts'
import { anonimizar } from './anonimizar.ts'
import type { Provedor } from './provedor.ts'

/** Tudo que vem de fora (Supabase, Claude) entra por aqui — nos testes, versões falsas. */
export type Dependencias = {
  /** Devolve o id do usuário logado, ou null. */
  autenticar(req: Request): Promise<string | null>
  /** Conta um uso de IA hoje para quem fez o pedido; false se passou do limite diário. */
  registrarUso(req: Request, userId: string): Promise<boolean>
  provedor: Provedor
  acoes: Acoes
}

type CodigoErro =
  | 'sem_login'
  | 'acao_desconhecida'
  | 'entrada_invalida'
  | 'limite'
  | 'resposta_invalida'
  | 'provedor'
  | 'demorou'
  | 'ocupada'
  | 'sem_cota'
  | 'metodo'

const MENSAGENS: Record<CodigoErro, string> = {
  sem_login: 'Entre com sua conta para usar a IA.',
  acao_desconhecida: 'Ação de IA desconhecida.',
  entrada_invalida: 'Os dados enviados estão incompletos ou em formato errado.',
  limite: 'Você chegou ao limite de usos de IA de hoje. Tente amanhã.',
  resposta_invalida: 'A IA respondeu num formato inesperado. Nada foi salvo; tente de novo.',
  provedor: 'Não deu para falar com a IA agora. Tente de novo em instantes.',
  demorou: 'A IA demorou demais para responder. Tente de novo em instantes.',
  ocupada: 'A IA gratuita está sobrecarregada agora. Tente de novo em alguns minutos.',
  sem_cota: 'A cota grátis da IA foi atingida. Espere 1 minuto e tente de novo; se continuar, ela só volta amanhã.',
  metodo: 'Use POST.',
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function erro(status: number, codigo: CodigoErro, detalhes?: unknown): Response {
  return responder(status, { erro: codigo, mensagem: MENSAGENS[codigo], ...(detalhes ? { detalhes } : {}) })
}

/**
 * Porta de entrada da IA: login → ação existe → entrada válida → limite diário →
 * provedor → saída validada pelo esquema. Resposta inválida nunca chega ao app.
 */
export function criarHandler(deps: Dependencias) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    if (req.method !== 'POST') return erro(405, 'metodo')

    const userId = await deps.autenticar(req).catch(() => null)
    if (!userId) return erro(401, 'sem_login')

    let corpo: { acao?: unknown; entrada?: unknown }
    try {
      corpo = (await req.json()) as typeof corpo
    } catch {
      return erro(400, 'entrada_invalida')
    }

    const nome = corpo?.acao
    if (typeof nome !== 'string' || !Object.hasOwn(deps.acoes, nome)) {
      return erro(404, 'acao_desconhecida')
    }
    const acao = deps.acoes[nome]

    const entrada = acao.entrada.safeParse(corpo.entrada)
    if (!entrada.success) {
      return erro(400, 'entrada_invalida', entrada.error.issues.map((i) => i.path.join('.')))
    }

    const dentroDoLimite = await deps.registrarUso(req, userId).catch((e) => {
      console.error('Falha ao registrar uso:', e)
      return null
    })
    if (dentroDoLimite === null) return erro(502, 'provedor')
    if (!dentroDoLimite) return erro(429, 'limite')

    let bruto: unknown
    const inicio = Date.now()
    try {
      const pedido = acao.montar(entrada.data)
      if (acao.podeReserva) pedido.anonimo = acao.montar(anonimizar(entrada.data)).mensagem
      bruto = await deps.provedor.gerar(pedido, acao.saida)
      console.log(JSON.stringify({ acao: nome, ms: Date.now() - inicio, ok: true }))
    } catch (e) {
      const nomeErro = (e as { name?: string })?.name
      console.error(JSON.stringify({ acao: nome, ms: Date.now() - inicio, ok: false, erro: String(e) }))
      if (nomeErro === 'TimeoutError' || nomeErro === 'AbortError') return erro(504, 'demorou')
      if (nomeErro === 'IAOcupada') return erro(503, 'ocupada')
      if (nomeErro === 'IASemCota') return erro(429, 'sem_cota')
      return erro(502, 'provedor')
    }

    const saida = acao.saida.safeParse(bruto)
    if (!saida.success) {
      console.error(JSON.stringify({ acao: nome, respostaInvalida: saida.error.issues.slice(0, 5) }))
      return erro(502, 'resposta_invalida')
    }

    return responder(200, { resultado: saida.data })
  }
}
