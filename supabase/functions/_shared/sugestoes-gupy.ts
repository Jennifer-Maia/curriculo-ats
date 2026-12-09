/**
 * Vagas sugeridas da Gupy (spec 0009). MCP público para candidatos, sem login. Sem IA e sem dado
 * pessoal: para a Gupy vão só os termos de busca e os filtros. As vagas entram no mesmo catálogo da
 * Sólides (vagas_solides), com fonte 'gupy' e chave "gupy:<id>".
 */
import { CONFIG_BUSCA, type DependenciasBusca, type LinhaVagaSolides } from './sugestoes-solides.ts'

export const URL_MCP_GUPY = 'https://candidates.mcp.api.gupy.io/mcp'

/** Vagas por termo (a busca vem das mais novas para as mais antigas). */
const POR_TERMO = 30
/** Vaga publicada há mais tempo que isso não entra (a Gupy devolve até vagas de anos atrás). */
const DIAS_MAXIMO = 30
/** Máximo de vagas novas gravadas por execução. */
const MAXIMO_NOVAS = 30

export type VagaGupyApi = {
  id: number
  name?: string
  description?: string
  careerPageName?: string
  type?: string
  publishedDate?: string
  city?: string
  state?: string
  jobUrl?: string
  workplaceType?: string
  isConfidentialCareerPage?: boolean
  salary?: { status?: string; label?: string }
}

const TIPOS_FORA = new Set(['vacancy_type_talent_pool', 'vacancy_type_internship', 'vacancy_type_apprentice'])

const CONTRATOS: Record<string, string> = {
  vacancy_type_effective: 'CLT',
  vacancy_legal_entity: 'PJ',
  vacancy_type_temporary: 'Temporário',
  vacancy_type_freelancer: 'Freelancer',
  vacancy_type_trainee: 'Trainee',
  vacancy_type_outsource: 'Terceirizado',
  vacancy_type_intermittent: 'Intermitente',
}

const sem = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const NIVEL_QUERO = /\b(junior|jr|pleno|pl)\b/
const NIVEL_FORA =
  /\b(senior|sr|especialista|lead|lider|principal|staff|coordenador|coordenadora|gerente|estagio|estagiario|estagiaria)\b/

/** Remota, recente, não é banco de talentos/estágio e o título não indica só um nível acima. */
export function serveParaMimGupy(v: VagaGupyApi, hoje: Date = new Date()): boolean {
  if (v.workplaceType !== 'remote') return false
  if (TIPOS_FORA.has(v.type ?? '')) return false
  const publicada = Date.parse(v.publishedDate ?? '')
  if (Number.isNaN(publicada) || hoje.getTime() - publicada > DIAS_MAXIMO * 86_400_000) return false
  const titulo = sem(v.name ?? '')
  if (titulo.includes('banco de talentos')) return false
  return NIVEL_QUERO.test(titulo) || !NIVEL_FORA.test(titulo)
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

export function paraLinhaGupy(v: VagaGupyApi): LinhaVagaSolides {
  const data = (v.publishedDate ?? '').slice(0, 10)
  return {
    solides_id: `gupy:${v.id}`,
    fonte: 'gupy',
    cargo: v.name ?? '',
    // Vaga confidencial: nunca tentar descobrir a empresa.
    empresa: v.isConfidentialCareerPage ? 'Empresa confidencial' : (v.careerPageName ?? ''),
    local: [v.city, v.state].filter(Boolean).join('/'),
    contrato: CONTRATOS[v.type ?? ''] ?? '',
    senioridade: '',
    link: limparLink(v.jobUrl ?? ''),
    descricao: v.description ?? '',
    publicada_em: /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null,
    salario: v.salary?.status && v.salary.status !== 'not_disclosed' ? (v.salary.label ?? '') : '',
  }
}

/** Busca na Gupy (um pedido por termo) e guarda só as vagas novas que servem. */
export async function buscarNovasGupy(deps: DependenciasBusca, hoje: Date = new Date()): Promise<{ novas: number }> {
  const respostas = await Promise.allSettled(
    CONFIG_BUSCA.searchQueries.map((term) =>
      deps.mcp.chamar('search_jobs', {
        term,
        workplaceTypes: 'remote',
        sortBy: 'publishedDate',
        sortOrder: 'desc',
        limit: POR_TERMO,
      }),
    ),
  )
  if (respostas.every((r) => r.status === 'rejected')) throw new Error('Gupy não respondeu')

  const porId = new Map<string, VagaGupyApi>()
  for (const r of respostas) {
    if (r.status !== 'fulfilled') continue
    const vagas = (r.value as { data?: { data?: VagaGupyApi[] } })?.data?.data ?? []
    for (const v of vagas) if (v?.id && serveParaMimGupy(v, hoje)) porId.set(`gupy:${v.id}`, v)
  }
  const conhecidos = await deps.idsConhecidos([...porId.keys()])
  const linhas = [...porId.entries()]
    .filter(([id]) => !conhecidos.has(id))
    .slice(0, MAXIMO_NOVAS)
    .map(([, v]) => paraLinhaGupy(v))
  if (linhas.length === 0) return { novas: 0 }
  await deps.salvar(linhas)
  return { novas: linhas.length }
}
