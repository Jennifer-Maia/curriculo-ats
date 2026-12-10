import { describe, expect, it, vi } from 'vitest'
import { mesmaVaga } from './filtros-vagas.ts'
import { buscarNovasJoonow, paraLinhaJoonow, type VagaJoonowApi } from './sugestoes-joonow.ts'
import type { Mcp } from './mcp.ts'

const vagaApi = (id: string, extra: Partial<VagaJoonowApi> = {}): VagaJoonowApi => ({
  id,
  title: `Engenheiro de Dados ${id}`,
  url: `https://www.joonow.com/pt-br/vaga/engenheiro-de-dados-${id}`,
  company: { name: `Empresa ${id}` },
  location: { city: null, region: null, country: 'BR' },
  workModel: 'Remote',
  employmentType: 'FullTime',
  seniority: 'Unknown',
  postedAt: '2026-12-08T13:00:00Z',
  ...extra,
})

describe('mesmaVaga', () => {
  it('mesmo título e empresa com palavra em comum', () => {
    expect(
      mesmaVaga({ cargo: 'Engenheiro de Dados Sênior', empresa: 'Consórcio Mycon' }, { cargo: 'Engenheiro de dados sênior', empresa: 'Mycon' }),
    ).toBe(true)
    expect(mesmaVaga({ cargo: 'ENGENHEIRO DADOS', empresa: 'Stefanini' }, { cargo: 'Engenheiro Dados', empresa: 'Stefanini Group' })).toBe(
      true,
    )
  })

  it('empresa diferente ou só palavra genérica em comum: não é a mesma', () => {
    expect(mesmaVaga({ cargo: 'Data Engineer', empresa: 'Hitss Brasil' }, { cargo: 'Data Engineer', empresa: 'BIP Brasil' })).toBe(false)
    expect(mesmaVaga({ cargo: 'Data Engineer', empresa: 'Stone' }, { cargo: 'Data Engineer Pleno', empresa: 'Stone' })).toBe(false)
  })
})

describe('paraLinhaJoonow', () => {
  it('vira linha com fonte joonow, chave com prefixo, link da Joonow e a descrição', () => {
    expect(paraLinhaJoonow(vagaApi('k3j9x2m4pq', { location: { city: 'Campinas', region: 'SP', country: 'BR' } }), 'Descrição')).toEqual({
      solides_id: 'joonow:k3j9x2m4pq',
      fonte: 'joonow',
      cargo: 'Engenheiro de Dados k3j9x2m4pq',
      empresa: 'Empresa k3j9x2m4pq',
      local: 'Campinas/SP',
      contrato: 'Tempo integral',
      senioridade: '',
      link: 'https://www.joonow.com/pt-br/vaga/engenheiro-de-dados-k3j9x2m4pq',
      descricao: 'Descrição',
      publicada_em: '2026-12-08',
      salario: '',
    })
  })

  it('contrato: Contractor vira PJ; desconhecido fica vazio', () => {
    expect(paraLinhaJoonow(vagaApi('a', { employmentType: 'Contractor' }), '').contrato).toBe('PJ')
    expect(paraLinhaJoonow(vagaApi('a', { employmentType: 'Unknown' }), '').contrato).toBe('')
  })
})

describe('buscarNovasJoonow', () => {
  function montar(
    porTermo: Record<string, VagaJoonowApi[]>,
    opcoes: { conhecidos?: string[]; outras?: { cargo: string; empresa: string }[]; detalheFalha?: boolean } = {},
  ) {
    const chamar = vi.fn(async (f: string, args: Record<string, unknown>) => {
      if (f === 'get_job') {
        if (opcoes.detalheFalha) throw new Error('fora do ar')
        return { id: args.id, description: `Descrição completa ${args.id}` }
      }
      const vagas = porTermo[args.query as string]
      if (vagas === undefined) throw new Error('fora do ar')
      return { jobs: vagas, total: vagas.length }
    })
    const mcp: Mcp = { chamar }
    const salvar = vi.fn().mockResolvedValue(undefined)
    const deps = {
      mcp,
      idsConhecidos: vi.fn().mockResolvedValue(new Set(opcoes.conhecidos ?? [])),
      salvar,
      vagasDeOutrasFontes: vi.fn().mockResolvedValue(opcoes.outras ?? []),
    }
    return { deps, chamar, salvar }
  }

  const todos = (vagas: VagaJoonowApi[] = []) => ({
    'engenheiro de dados': vagas,
    'analytics engineer': [],
    'data engineer': [],
    databricks: [],
    pyspark: [],
  })

  it('busca cada termo, só remoto no Brasil, dos últimos 30 dias', async () => {
    const { deps, chamar } = montar(todos())
    await buscarNovasJoonow(deps)
    expect(chamar).toHaveBeenCalledWith('search_jobs', {
      query: 'pyspark',
      workModel: ['Remote'],
      country: 'BR',
      postedWithinDays: 30,
      sort: 'date',
      limit: 20,
    })
  })

  it('salva só as novas que servem, sem repetidas de outra fonte, com a descrição do get_job', async () => {
    const { deps, chamar, salvar } = montar(
      {
        ...todos([
          vagaApi('a1'),
          vagaApi('b2'),
          vagaApi('c3', { title: 'Engenheiro de Dados Sênior' }),
          vagaApi('d4', { title: 'Engenheiro de Dados', company: { name: 'Consórcio Mycon' } }),
        ]),
        databricks: [vagaApi('a1')],
      },
      { conhecidos: ['joonow:b2'], outras: [{ cargo: 'Engenheiro de Dados', empresa: 'Mycon' }] },
    )
    expect(await buscarNovasJoonow(deps)).toEqual({ novas: 1 })
    expect(chamar).toHaveBeenCalledWith('get_job', { id: 'a1' })
    expect(chamar).not.toHaveBeenCalledWith('get_job', { id: 'b2' })
    const linhas = salvar.mock.calls[0][0]
    expect(linhas.map((l: { solides_id: string }) => l.solides_id)).toEqual(['joonow:a1'])
    expect(linhas[0].descricao).toBe('Descrição completa a1')
  })

  it('só remoto: vaga híbrida que escapou da busca não entra', async () => {
    const { deps } = montar(todos([vagaApi('a1', { workModel: 'Hybrid' })]))
    expect(await buscarNovasJoonow(deps)).toEqual({ novas: 0 })
  })

  it('a busca da Joonow é ampla: só entra título de dados, e sem cargo de gestão', async () => {
    const { deps, salvar } = montar(
      todos([
        vagaApi('a1', { title: 'Director of Operations' }),
        vagaApi('a2', { title: 'Security Engineer' }),
        vagaApi('a3', { title: 'Analytics Engineering Manager, Data Platform' }),
        vagaApi('a4', { title: 'Head of Data' }),
        vagaApi('a5', { title: 'Analista de Dados Pleno' }),
        vagaApi('a6', { title: 'FBS Associate Analytics Engineer' }),
        vagaApi('a7', { title: 'Engenheiro de BI' }),
        vagaApi('a8', { title: 'Data Engineer', seniority: 'Management' }),
      ]),
    )
    await buscarNovasJoonow(deps)
    expect(salvar.mock.calls[0][0].map((l: { cargo: string }) => l.cargo)).toEqual([
      'Analista de Dados Pleno',
      'FBS Associate Analytics Engineer',
      'Engenheiro de BI',
    ])
  })

  it('se o get_job falhar, grava sem descrição', async () => {
    const { deps, salvar } = montar(todos([vagaApi('a1')]), { detalheFalha: true })
    expect(await buscarNovasJoonow(deps)).toEqual({ novas: 1 })
    expect(salvar.mock.calls[0][0][0].descricao).toBe('')
  })

  it('todos os termos falhando é erro', async () => {
    const { deps } = montar({})
    await expect(buscarNovasJoonow(deps)).rejects.toThrow()
  })
})
