/**
 * Vagas sugeridas da Joonow (spec 0010). Buscador brasileiro que reúne vagas de sites de carreira e de
 * plataformas de recrutamento. MCP público, sem login. Sem IA e sem dado pessoal: para a Joonow vão só
 * os termos de busca e os filtros. Muitas vagas repetem as de outras fontes: essas não entram.
 */
import { limparLink, mesmaVaga, tituloDeDados, tituloServe } from './filtros-vagas.ts'
import { CONFIG_BUSCA, type DependenciasBusca, type LinhaVagaSolides } from './sugestoes-solides.ts'

export const URL_MCP_JOONOW = 'https://www.joonow.com/mcp'

/** Máximo de vagas novas detalhadas por execução (cada uma é um get_job). */
const MAXIMO_NOVAS = 30

export type VagaJoonowApi = {
  id: string
  title?: string
  url?: string
  company?: { name?: string | null } | null
  location?: { city?: string | null; region?: string | null; country?: string | null } | null
  workModel?: string
  employmentType?: string
  seniority?: string
  postedAt?: string
}

const CONTRATOS: Record<string, string> = {
  FullTime: 'Tempo integral',
  PartTime: 'Meio período',
  Contractor: 'PJ',
  Temporary: 'Temporário',
}

export function paraLinhaJoonow(v: VagaJoonowApi, descricao: string): LinhaVagaSolides {
  const data = (v.postedAt ?? '').slice(0, 10)
  return {
    solides_id: `joonow:${v.id}`,
    fonte: 'joonow',
    cargo: v.title ?? '',
    empresa: v.company?.name ?? '',
    local: [v.location?.city, v.location?.region].filter(Boolean).join('/'),
    contrato: CONTRATOS[v.employmentType ?? ''] ?? '',
    senioridade: '',
    link: limparLink(v.url ?? ''),
    descricao,
    publicada_em: /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null,
    salario: '',
  }
}

const serve = (v: VagaJoonowApi) =>
  v.workModel === 'Remote' &&
  !['Intern', 'Apprentice', 'Management', 'Executive'].includes(v.seniority ?? '') &&
  tituloDeDados(v.title ?? '') &&
  tituloServe(v.title ?? '')

export type DependenciasJoonow = DependenciasBusca & {
  /** Cargo e empresa das vagas recentes das outras fontes, para tirar as repetidas. */
  vagasDeOutrasFontes(): Promise<{ cargo: string; empresa: string }[]>
}

/** Busca na Joonow (um pedido por termo) e guarda só as vagas novas, que servem e não são repetidas. */
export async function buscarNovasJoonow(deps: DependenciasJoonow): Promise<{ novas: number }> {
  const respostas = await Promise.allSettled(
    CONFIG_BUSCA.searchQueries.map((query) =>
      deps.mcp.chamar('search_jobs', {
        query,
        workModel: ['Remote'],
        country: 'BR',
        postedWithinDays: 30,
        sort: 'date',
        limit: 20,
      }),
    ),
  )
  if (respostas.every((r) => r.status === 'rejected')) throw new Error('Joonow não respondeu')

  const porId = new Map<string, VagaJoonowApi>()
  for (const r of respostas) {
    if (r.status !== 'fulfilled') continue
    for (const v of (r.value as { jobs?: VagaJoonowApi[] })?.jobs ?? [])
      if (v?.id && serve(v)) porId.set(`joonow:${v.id}`, v)
  }
  const [conhecidos, outras] = await Promise.all([deps.idsConhecidos([...porId.keys()]), deps.vagasDeOutrasFontes()])
  const novas = [...porId.entries()]
    .filter(([id]) => !conhecidos.has(id))
    .map(([, v]) => v)
    .filter((v) => !outras.some((o) => mesmaVaga({ cargo: v.title ?? '', empresa: v.company?.name ?? '' }, o)))
    .slice(0, MAXIMO_NOVAS)
  if (novas.length === 0) return { novas: 0 }

  const linhas: LinhaVagaSolides[] = []
  for (const v of novas) {
    const detalhe = (await deps.mcp.chamar('get_job', { id: v.id }).catch(() => null)) as { description?: string } | null
    linhas.push(paraLinhaJoonow(v, detalhe?.description ?? ''))
  }
  await deps.salvar(linhas)
  return { novas: linhas.length }
}
