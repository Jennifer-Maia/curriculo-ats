/**
 * Vagas sugeridas da Sólides (spec 0008) e o que é comum às fontes (spec 0009). Sem IA e sem dado pessoal: para a Sólides vão só os
 * termos de busca e os filtros. As vagas são públicas e ficam num catálogo comum (vagas_solides).
 */
import type { Mcp } from './mcp.ts'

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
  /** 'solides' (padrão no banco), 'gupy' (spec 0009) ou 'joonow' (spec 0010). */
  fonte?: 'solides' | 'gupy' | 'joonow'
  /** Faixa salarial, quando a vaga informa (só a Gupy traz). */
  salario?: string
}

export { clienteMcp, lerRespostaMcp, type Mcp } from './mcp.ts'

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

export type ResultadoBusca = { novas: number; falhas: string[] }

/** Busca em todas as fontes ao mesmo tempo. Uma fonte fora do ar não derruba as outras. */
export async function buscarEmTodas(fontes: Record<string, () => Promise<{ novas: number }>>): Promise<ResultadoBusca> {
  const nomes = Object.keys(fontes)
  const resultados = await Promise.allSettled(nomes.map((n) => fontes[n]()))
  const falhas = nomes.filter((_, i) => resultados[i].status === 'rejected')
  if (falhas.length === nomes.length) throw new Error(`nenhuma fonte respondeu: ${falhas.join(', ')}`)
  const novas = resultados.reduce((t, r) => t + (r.status === 'fulfilled' ? r.value.novas : 0), 0)
  return { novas, falhas }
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
  buscar(): Promise<{ novas: number; falhas?: string[] }>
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
        mensagem: 'Não consegui buscar vagas na Sólides nem na Gupy agora. Tente de novo mais tarde.',
      })
    }
  }
}
