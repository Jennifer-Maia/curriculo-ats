import { describe, expect, it, vi } from 'vitest'
import { buscarNovasGupy, paraLinhaGupy, serveParaMimGupy, type VagaGupyApi } from './sugestoes-gupy.ts'
import { buscarEmTodas } from './sugestoes-solides.ts'
import type { Mcp } from './mcp.ts'

const HOJE = new Date('2026-12-09T11:00:00Z')

const vagaApi = (id: number, extra: Partial<VagaGupyApi> = {}): VagaGupyApi => ({
  id,
  name: `Engenheiro de Dados ${id}`,
  description: `Descrição completa ${id}: Databricks, PySpark e SQL.`,
  careerPageName: `Empresa ${id}`,
  type: 'vacancy_type_effective',
  publishedDate: '2026-12-08T13:00:00.000Z',
  city: 'Campinas',
  state: 'São Paulo',
  jobUrl: `https://empresa${id}.gupy.io/job/abc${id}?jobBoardSource=mcp_candidate`,
  workplaceType: 'remote',
  isConfidentialCareerPage: false,
  salary: { status: 'not_disclosed', label: 'Esta vaga não possui faixa salarial informada.' },
  ...extra,
})

describe('serveParaMimGupy', () => {
  const serve = (extra: Partial<VagaGupyApi>) => serveParaMimGupy(vagaApi(1, extra), HOJE)

  it('vaga remota recente sem nível no título serve', () => {
    expect(serve({})).toBe(true)
  })

  it('só remoto', () => {
    expect(serve({ workplaceType: 'hybrid' })).toBe(false)
  })

  it('só vagas dos últimos 30 dias', () => {
    expect(serve({ publishedDate: '2026-11-10T10:00:00.000Z' })).toBe(true)
    expect(serve({ publishedDate: '2026-11-08T10:00:00.000Z' })).toBe(false)
    expect(serve({ publishedDate: '2022-12-13T17:52:57.000Z' })).toBe(false)
    expect(serve({ publishedDate: undefined })).toBe(false)
  })

  it('tira banco de talentos, estágio e jovem aprendiz', () => {
    expect(serve({ type: 'vacancy_type_talent_pool' })).toBe(false)
    expect(serve({ name: 'Banco de talentos - Engenheiro de Dados' })).toBe(false)
    expect(serve({ type: 'vacancy_type_internship' })).toBe(false)
    expect(serve({ type: 'vacancy_type_apprentice' })).toBe(false)
  })

  it('tira título só com nível acima (ou estágio); mantém se também cita júnior ou pleno', () => {
    for (const name of [
      'Engenheiro de Dados Sênior',
      'Engenheiro de Dados SR - Líder Técnico',
      'Engenheiro de Dados GCP Especialista',
      'Lead Data Engineer',
      'Staff Data Engineer',
      'Coordenador de Dados',
      'Estágio em Engenharia de Dados',
    ])
      expect(serve({ name }), name).toBe(false)
    for (const name of [
      'Engenheiro de Dados PL/SR',
      'Engenheiro(a) de Integração de Dados Pl. - Brasil',
      'ENGENHEIRO DE DADOS JR',
      'Pessoa Engenheira de Dados - Foco em Power Platform',
    ])
      expect(serve({ name }), name).toBe(true)
  })
})

describe('paraLinhaGupy', () => {
  it('vira linha do catálogo com fonte gupy e chave com prefixo', () => {
    expect(paraLinhaGupy(vagaApi(42))).toEqual({
      solides_id: 'gupy:42',
      fonte: 'gupy',
      cargo: 'Engenheiro de Dados 42',
      empresa: 'Empresa 42',
      local: 'Campinas/São Paulo',
      contrato: 'CLT',
      senioridade: '',
      link: 'https://empresa42.gupy.io/job/abc42',
      descricao: 'Descrição completa 42: Databricks, PySpark e SQL.',
      publicada_em: '2026-12-08',
      salario: '',
    })
  })

  it('vaga confidencial mostra "Empresa confidencial"', () => {
    expect(paraLinhaGupy(vagaApi(1, { isConfidentialCareerPage: true, careerPageName: 'Pagina X' })).empresa).toBe(
      'Empresa confidencial',
    )
  })

  it('mostra o salário só quando a vaga informa', () => {
    expect(paraLinhaGupy(vagaApi(1, { salary: { status: 'range', label: 'R$ 8.000 a R$ 10.000' } })).salario).toBe(
      'R$ 8.000 a R$ 10.000',
    )
    expect(paraLinhaGupy(vagaApi(1, { type: 'vacancy_legal_entity' })).contrato).toBe('PJ')
  })
})

describe('buscarNovasGupy', () => {
  function montar(porTermo: Record<string, VagaGupyApi[]>, conhecidos: string[] = []) {
    const chamar = vi.fn(async (_f: string, args: Record<string, unknown>) => {
      const vagas = porTermo[args.term as string]
      if (vagas === undefined) throw new Error('fora do ar')
      return { data: { data: vagas, pagination: { total: vagas.length } } }
    })
    const mcp: Mcp = { chamar }
    const salvar = vi.fn().mockResolvedValue(undefined)
    const idsConhecidos = vi.fn().mockResolvedValue(new Set(conhecidos))
    return { deps: { mcp, idsConhecidos, salvar }, chamar, salvar, idsConhecidos }
  }

  const todos = (vagas: VagaGupyApi[] = []) => ({
    'engenheiro de dados': vagas,
    'analytics engineer': [],
    'data engineer': [],
    databricks: [],
    pyspark: [],
  })

  it('busca cada termo, só remoto, das mais novas', async () => {
    const { deps, chamar } = montar(todos())
    await buscarNovasGupy(deps, HOJE)
    expect(chamar).toHaveBeenCalledTimes(5)
    expect(chamar).toHaveBeenCalledWith('search_jobs', {
      term: 'databricks',
      workplaceTypes: 'remote',
      sortBy: 'publishedDate',
      sortOrder: 'desc',
      limit: 30,
    })
  })

  it('salva uma vez só a vaga que veio em dois termos, e só as novas que servem', async () => {
    const { deps, salvar, idsConhecidos } = montar(
      { ...todos([vagaApi(1), vagaApi(2), vagaApi(3, { name: 'Engenheiro de Dados Sênior' })]), databricks: [vagaApi(1)] },
      ['gupy:2'],
    )
    expect(await buscarNovasGupy(deps, HOJE)).toEqual({ novas: 1 })
    expect(idsConhecidos).toHaveBeenCalledWith(['gupy:1', 'gupy:2'])
    expect(salvar.mock.calls[0][0].map((l: { solides_id: string }) => l.solides_id)).toEqual(['gupy:1'])
  })

  it('um termo falhando não derruba os outros', async () => {
    const { deps, salvar } = montar({ 'engenheiro de dados': [vagaApi(1)] })
    expect(await buscarNovasGupy(deps, HOJE)).toEqual({ novas: 1 })
    expect(salvar).toHaveBeenCalled()
  })

  it('todos os termos falhando é erro', async () => {
    const { deps } = montar({})
    await expect(buscarNovasGupy(deps, HOJE)).rejects.toThrow()
  })

  it('nada novo: não salva', async () => {
    const { deps, salvar } = montar(todos([vagaApi(1)]), ['gupy:1'])
    expect(await buscarNovasGupy(deps, HOJE)).toEqual({ novas: 0 })
    expect(salvar).not.toHaveBeenCalled()
  })
})

describe('buscarEmTodas', () => {
  it('soma as vagas novas das fontes', async () => {
    expect(
      await buscarEmTodas({ solides: async () => ({ novas: 2 }), gupy: async () => ({ novas: 3 }) }),
    ).toEqual({ novas: 5, falhas: [] })
  })

  it('se uma fonte falha, a outra conta e a falha é informada', async () => {
    expect(
      await buscarEmTodas({
        solides: async () => ({ novas: 2 }),
        gupy: async () => {
          throw new Error('fora do ar')
        },
      }),
    ).toEqual({ novas: 2, falhas: ['gupy'] })
  })

  it('se todas falham, é erro', async () => {
    const falha = async () => {
      throw new Error('x')
    }
    await expect(buscarEmTodas({ solides: falha, gupy: falha })).rejects.toThrow()
  })
})
