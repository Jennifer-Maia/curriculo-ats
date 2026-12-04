/**
 * Vagas sugeridas da Sólides (spec 0008). Sem IA e sem dado pessoal: para a Sólides vão só os
 * termos de busca e os filtros. As vagas são públicas e ficam num catálogo comum (vagas_solides).
 */

export const URL_MCP_SOLIDES = 'https://mcp.solides.com.br/ats/candidate'

/** O que buscar (por ora fixo; editar pela tela fica para depois). */
export const CONFIG_BUSCA = {
  searchQueries: ['engenheiro de dados', 'analytics engineer', 'data engineer', 'databricks', 'pyspark'],
  jobsType: ['remoto'],
  seniorities: ['junior', 'pleno'],
  limit: 50,
  perQueryLimit: 14,
  compact: true,
}

/** Máximo de vagas novas detalhadas por execução (cada uma é uma chamada à Sólides). */
const MAXIMO_NOVAS = 30

export type VagaSolidesApi = {
  id: string
  titulo?: string
  empresa?: string
  local?: string
  modalidade?: string
  senioridade?: string
  contrato?: string
  publicado_em?: string
  link_candidatura?: string
  descricao?: string
}

export type LinhaVagaSolides = {
  solides_id: string
  cargo: string
  empresa: string
  local: string
  contrato: string
  senioridade: string
  link: string
  descricao: string
  publicada_em: string | null
}

export interface Mcp {
  chamar(ferramenta: string, args: Record<string, unknown>): Promise<unknown>
}

/** Corpo da resposta (JSON ou SSE) → o JSON que a ferramenta devolveu como texto. */
export function lerRespostaMcp(corpo: string): unknown {
  const t = corpo.trim()
  const json = t.startsWith('{')
    ? t
    : t
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('')
  const msg = JSON.parse(json) as {
    result?: { content?: { type: string; text?: string }[]; isError?: boolean }
    error?: { message?: string }
  }
  if (msg.error) throw new Error(msg.error.message ?? 'erro no MCP')
  const texto = msg.result?.content?.find((c) => c.type === 'text')?.text
  if (texto === undefined || msg.result?.isError) throw new Error(texto ?? 'resposta vazia do MCP')
  return JSON.parse(texto)
}

/** Cliente MCP mínimo (HTTP "streamable"): abre a sessão na primeira chamada. */
export function clienteMcp(url: string, fazerFetch: typeof fetch = fetch): Mcp {
  let sessao: Promise<string | null> | null = null
  let proximoId = 1

  const enviar = (corpo: object, idSessao: string | null) =>
    fazerFetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(idSessao ? { 'mcp-session-id': idSessao } : {}),
      },
      body: JSON.stringify(corpo),
    })

  async function abrir(): Promise<string | null> {
    const r = await enviar(
      {
        jsonrpc: '2.0',
        id: proximoId++,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'curriculo-ats', version: '1' } },
      },
      null,
    )
    if (!r.ok) throw new Error(`MCP initialize ${r.status}`)
    const id = r.headers.get('mcp-session-id')
    await r.body?.cancel()
    await enviar({ jsonrpc: '2.0', method: 'notifications/initialized' }, id).then((x) => x.body?.cancel())
    return id
  }

  return {
    async chamar(ferramenta, args) {
      sessao ??= abrir()
      const id = await sessao
      const r = await enviar(
        { jsonrpc: '2.0', id: proximoId++, method: 'tools/call', params: { name: ferramenta, arguments: args } },
        id,
      )
      if (!r.ok) throw new Error(`MCP ${ferramenta} ${r.status}`)
      return lerRespostaMcp(await r.text())
    },
  }
}

const sem = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Só remoto, júnior ou pleno (a busca já filtra; aqui é a garantia). */
export function serveParaMim(v: VagaSolidesApi): boolean {
  const senioridade = sem(v.senioridade ?? '')
  return sem(v.modalidade ?? '') === 'remoto' && /\b(junior|pleno)\b/.test(senioridade)
}

/** Link limpo, sem a marca de origem. */
function limparLink(link: string): string {
  try {
    const u = new URL(link)
    return `${u.origin}${u.pathname}`
  } catch {
    return link
  }
}

function paraLinha(v: VagaSolidesApi, descricao: string): LinhaVagaSolides {
  return {
    solides_id: String(v.id),
    cargo: v.titulo ?? '',
    empresa: v.empresa ?? '',
    local: v.local ?? '',
    contrato: v.contrato ?? '',
    senioridade: v.senioridade ?? '',
    link: limparLink(v.link_candidatura ?? ''),
    descricao,
    publicada_em: /^\d{4}-\d{2}-\d{2}$/.test(v.publicado_em ?? '') ? v.publicado_em! : null,
  }
}

export type DependenciasBusca = {
  mcp: Mcp
  /** Quais destes ids já estão no catálogo. */
  idsConhecidos(ids: string[]): Promise<Set<string>>
  salvar(linhas: LinhaVagaSolides[]): Promise<void>
}

/** Busca na Sólides e guarda só as vagas novas que servem, com a descrição completa. */
export async function buscarNovas(deps: DependenciasBusca): Promise<{ novas: number }> {
  const r = (await deps.mcp.chamar('buscar_vagas_por_perfil', CONFIG_BUSCA)) as { vagas?: VagaSolidesApi[] }
  const servem = (r.vagas ?? []).filter((v) => v?.id && serveParaMim(v))
  const conhecidos = await deps.idsConhecidos(servem.map((v) => String(v.id)))
  const novas = servem.filter((v) => !conhecidos.has(String(v.id))).slice(0, MAXIMO_NOVAS)
  if (novas.length === 0) return { novas: 0 }

  const linhas: LinhaVagaSolides[] = []
  for (const v of novas) {
    const detalhe = (await deps.mcp.chamar('detalhar_vaga', { id: String(v.id) }).catch(() => null)) as VagaSolidesApi | null
    linhas.push(paraLinha(v, detalhe?.descricao || v.descricao || ''))
  }
  await deps.salvar(linhas)
  return { novas: linhas.length }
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

export type DependenciasHandler = {
  /** Pessoa logada ("Buscar agora") ou o agendamento diário (segredo). */
  autorizado(req: Request): Promise<boolean>
  buscar(): Promise<{ novas: number }>
}

export function criarHandlerSugestoes(deps: DependenciasHandler) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    if (req.method !== 'POST') return responder(405, { erro: 'metodo', mensagem: 'Use POST.' })
    if (!(await deps.autorizado(req).catch(() => false)))
      return responder(401, { erro: 'sem_login', mensagem: 'Entre com sua conta para buscar vagas.' })
    try {
      return responder(200, { resultado: await deps.buscar() })
    } catch {
      return responder(502, {
        erro: 'solides',
        mensagem: 'Não consegui buscar vagas na Sólides agora. Tente de novo mais tarde.',
      })
    }
  }
}
