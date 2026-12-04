import { describe, expect, it, vi } from 'vitest'
import {
  buscarNovas,
  clienteMcp,
  criarHandlerSugestoes,
  lerRespostaMcp,
  serveParaMim,
  type Mcp,
  type VagaSolidesApi,
} from './sugestoes-solides.ts'

const vagaApi = (id: string, extra: Partial<VagaSolidesApi> = {}): VagaSolidesApi => ({
  id,
  titulo: `Engenheiro de Dados ${id}`,
  empresa: `Empresa ${id}`,
  local: 'Curitiba/PR',
  modalidade: 'remoto',
  senioridade: 'Pleno',
  contrato: 'CLT',
  publicado_em: '2026-12-04',
  link_candidatura: `https://x.vagas.solides.com.br/vaga/${id}?applicationSource=solides-mcp`,
  descricao: 'resumo cortado...',
  ...extra,
})

describe('lerRespostaMcp', () => {
  const resposta = { jsonrpc: '2.0', id: 2, result: { content: [{ type: 'text', text: '{"a":1}' }] } }

  it('lê resposta em JSON', () => {
    expect(lerRespostaMcp(JSON.stringify(resposta))).toEqual({ a: 1 })
  })

  it('lê resposta em SSE (event-stream)', () => {
    const sse = `id: x\nevent: message\ndata: ${JSON.stringify(resposta)}\n\n`
    expect(lerRespostaMcp(sse)).toEqual({ a: 1 })
  })

  it('erro do servidor vira exceção', () => {
    expect(() => lerRespostaMcp('{"jsonrpc":"2.0","id":2,"error":{"code":-1,"message":"falhou"}}')).toThrow('falhou')
    expect(() => lerRespostaMcp('<html>')).toThrow()
  })
})

describe('clienteMcp', () => {
  it('abre sessão uma vez e manda o id da sessão nas chamadas', async () => {
    const pedidos: { metodo: string; sessao: string | null }[] = []
    const fetchFalso = vi.fn(async (_url: string, init: RequestInit) => {
      const corpo = JSON.parse(init.body as string)
      const headers = new Headers(init.headers)
      pedidos.push({ metodo: corpo.method, sessao: headers.get('mcp-session-id') })
      if (corpo.method === 'initialize')
        return new Response('{"jsonrpc":"2.0","id":1,"result":{}}', { headers: { 'mcp-session-id': 'S1' } })
      if (corpo.method === 'notifications/initialized') return new Response(null, { status: 202 })
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: corpo.id, result: { content: [{ type: 'text', text: '{"ok":true}' }] } }),
      )
    })
    const mcp = clienteMcp('https://mcp.exemplo', fetchFalso as unknown as typeof fetch)
    expect(await mcp.chamar('a', {})).toEqual({ ok: true })
    expect(await mcp.chamar('b', {})).toEqual({ ok: true })
    expect(pedidos.map((p) => p.metodo)).toEqual(['initialize', 'notifications/initialized', 'tools/call', 'tools/call'])
    expect(pedidos.slice(1).every((p) => p.sessao === 'S1')).toBe(true)
  })
})

describe('serveParaMim', () => {
  it('só remoto, júnior ou pleno', () => {
    expect(serveParaMim(vagaApi('1'))).toBe(true)
    expect(serveParaMim(vagaApi('2', { senioridade: 'Junior, Sênior' }))).toBe(true)
    expect(serveParaMim(vagaApi('3', { modalidade: 'hibrido' }))).toBe(false)
    expect(serveParaMim(vagaApi('4', { senioridade: 'Sênior, Especialista' }))).toBe(false)
  })
})

describe('buscarNovas', () => {
  function montar(vagas: VagaSolidesApi[], conhecidos: string[] = []) {
    const chamar = vi.fn(async (ferramenta: string, args: Record<string, unknown>) => {
      if (ferramenta === 'buscar_vagas_por_perfil') return { vagas }
      const v = vagas.find((x) => x.id === args.id)!
      return { ...v, descricao: `Descrição completa da vaga ${v.id}` }
    })
    const mcp: Mcp = { chamar }
    const salvar = vi.fn().mockResolvedValue(undefined)
    const deps = { mcp, idsConhecidos: vi.fn().mockResolvedValue(new Set(conhecidos)), salvar }
    return { deps, chamar, salvar }
  }

  it('busca só remoto júnior/pleno com os termos de dados', async () => {
    const { deps, chamar } = montar([])
    await buscarNovas(deps)
    const args = chamar.mock.calls[0][1]
    expect(args.jobsType).toEqual(['remoto'])
    expect(args.seniorities).toEqual(['junior', 'pleno'])
    expect(args.searchQueries).toEqual(expect.arrayContaining(['engenheiro de dados', 'analytics engineer', 'databricks']))
  })

  it('salva só as vagas novas, que servem, com a descrição completa', async () => {
    const { deps, chamar, salvar } = montar(
      [vagaApi('1'), vagaApi('2'), vagaApi('3', { modalidade: 'presencial' })],
      ['2'],
    )
    expect(await buscarNovas(deps)).toEqual({ novas: 1 })
    expect(chamar).toHaveBeenCalledWith('detalhar_vaga', { id: '1' })
    expect(chamar).not.toHaveBeenCalledWith('detalhar_vaga', { id: '2' })
    expect(salvar).toHaveBeenCalledWith([
      {
        solides_id: '1',
        cargo: 'Engenheiro de Dados 1',
        empresa: 'Empresa 1',
        local: 'Curitiba/PR',
        contrato: 'CLT',
        senioridade: 'Pleno',
        link: 'https://x.vagas.solides.com.br/vaga/1',
        descricao: 'Descrição completa da vaga 1',
        publicada_em: '2026-12-04',
      },
    ])
  })

  it('se o detalhe falhar, guarda o resumo da busca', async () => {
    const { deps, chamar, salvar } = montar([vagaApi('1')])
    chamar.mockImplementation(async (f: string) => {
      if (f === 'buscar_vagas_por_perfil') return { vagas: [vagaApi('1')] }
      throw new Error('fora do ar')
    })
    await buscarNovas(deps)
    expect(salvar.mock.calls[0][0][0].descricao).toBe('resumo cortado...')
  })

  it('nada novo: não salva', async () => {
    const { deps, salvar } = montar([vagaApi('1')], ['1'])
    expect(await buscarNovas(deps)).toEqual({ novas: 0 })
    expect(salvar).not.toHaveBeenCalled()
  })
})

describe('criarHandlerSugestoes', () => {
  const pedido = (metodo = 'POST') => new Request('https://f/buscar-sugestoes', { method: metodo })

  it('sem autorização: 401 e não busca', async () => {
    const buscar = vi.fn()
    const r = await criarHandlerSugestoes({ autorizado: async () => false, buscar })(pedido())
    expect(r.status).toBe(401)
    expect(buscar).not.toHaveBeenCalled()
  })

  it('autorizado: devolve quantas vagas novas', async () => {
    const r = await criarHandlerSugestoes({ autorizado: async () => true, buscar: async () => ({ novas: 3 }) })(pedido())
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ resultado: { novas: 3 } })
  })

  it('falha na Sólides: 502 com mensagem clara', async () => {
    const r = await criarHandlerSugestoes({
      autorizado: async () => true,
      buscar: async () => {
        throw new Error('x')
      },
    })(pedido())
    expect(r.status).toBe(502)
    expect(((await r.json()) as { mensagem: string }).mensagem).toMatch(/Sólides/)
  })

  it('OPTIONS responde CORS', async () => {
    const r = await criarHandlerSugestoes({ autorizado: async () => false, buscar: vi.fn() })(pedido('OPTIONS'))
    expect(r.status).toBe(204)
  })
})
