import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { criarHandler, type Dependencias } from './handler.ts'
import type { Acao } from './acoes.ts'
import type { Provedor } from './provedor.ts'

const eco: Acao<{ texto: string }, { maiusculo: string }> = {
  entrada: z.object({ texto: z.string().min(1) }),
  saida: z.object({ maiusculo: z.string() }),
  montar: (e) => ({ sistema: 'Responda em maiúsculas.', mensagem: e.texto }),
}

function deps(extra: Partial<Dependencias> = {}): Dependencias {
  const provedor: Provedor = {
    gerar: vi.fn().mockResolvedValue({ maiusculo: 'OLÁ' }),
  }
  return {
    autenticar: vi.fn().mockResolvedValue('u-1'),
    registrarUso: vi.fn().mockResolvedValue(true),
    provedor,
    acoes: { eco },
    ...extra,
  }
}

function pedido(corpo: unknown, metodo = 'POST') {
  return new Request('https://x.supabase.co/functions/v1/ia', {
    method: metodo,
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: metodo === 'POST' ? JSON.stringify(corpo) : undefined,
  })
}

async function json(r: Response) {
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> }
}

describe('handler da função de IA', () => {
  it('responde ao preflight de CORS', async () => {
    const r = await criarHandler(deps())(pedido(null, 'OPTIONS'))
    expect(r.status).toBe(204)
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })

  it('sem login → 401 e não chama a IA', async () => {
    const d = deps({ autenticar: vi.fn().mockResolvedValue(null) })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r).toEqual({ status: 401, corpo: { erro: 'sem_login', mensagem: expect.any(String) } })
    expect(d.provedor.gerar).not.toHaveBeenCalled()
  })

  it('ação desconhecida → 404', async () => {
    const r = await json(await criarHandler(deps())(pedido({ acao: 'nada', entrada: {} })))
    expect(r.status).toBe(404)
    expect(r.corpo.erro).toBe('acao_desconhecida')
  })

  it('entrada fora do esquema → 400 e não gasta uso', async () => {
    const d = deps()
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: '' } })))
    expect(r.status).toBe(400)
    expect(r.corpo.erro).toBe('entrada_invalida')
    expect(d.registrarUso).not.toHaveBeenCalled()
  })

  it('corpo que não é JSON → 400', async () => {
    const req = new Request('https://x/ia', { method: 'POST', body: 'oi' })
    const r = await json(await criarHandler(deps())(req))
    expect(r.status).toBe(400)
  })

  it('passou do limite diário → 429 e não chama a IA', async () => {
    const d = deps({ registrarUso: vi.fn().mockResolvedValue(false) })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(429)
    expect(r.corpo.erro).toBe('limite')
    expect(d.provedor.gerar).not.toHaveBeenCalled()
  })

  it('caminho feliz: monta o pedido, chama o provedor e devolve o resultado', async () => {
    const d = deps()
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r).toEqual({ status: 200, corpo: { resultado: { maiusculo: 'OLÁ' } } })
    expect(d.provedor.gerar).toHaveBeenCalledWith(
      { sistema: 'Responda em maiúsculas.', mensagem: 'olá' },
      eco.saida,
    )
    expect(d.registrarUso).toHaveBeenCalledWith(expect.any(Request), 'u-1')
  })

  it('resposta da IA fora do esquema → 502 resposta_invalida', async () => {
    const d = deps({ provedor: { gerar: vi.fn().mockResolvedValue({ outra: 1 }) } })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(502)
    expect(r.corpo.erro).toBe('resposta_invalida')
  })

  it('IA demorou demais → 504 com mensagem clara', async () => {
    const tempo = new DOMException('The operation timed out.', 'TimeoutError')
    const d = deps({ provedor: { gerar: vi.fn().mockRejectedValue(tempo) } })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(504)
    expect(r.corpo.erro).toBe('demorou')
  })

  it('IA gratuita sobrecarregada → 503 com mensagem clara', async () => {
    const ocupada = Object.assign(new Error('todos ocupados'), { name: 'IAOcupada' })
    const d = deps({ provedor: { gerar: vi.fn().mockRejectedValue(ocupada) } })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(503)
    expect(r.corpo.erro).toBe('ocupada')
  })

  it('reserva recebe versão sem dados pessoais só quando a ação permite', async () => {
    const gerar = vi.fn().mockResolvedValue({})
    const d = deps({ provedor: { gerar } })
    const corpo = { acao: 'eco', entrada: { texto: 'fale com ana@ex.com' } }
    await criarHandler(d)(pedido(corpo))
    expect(gerar.mock.calls[0][0].anonimo).toBeUndefined()
    const eco = { ...d.acoes.eco, podeReserva: true as const }
    await criarHandler({ ...d, acoes: { eco } })(pedido(corpo))
    expect(gerar.mock.calls[1][0].anonimo).not.toContain('ana@ex.com')
    expect(gerar.mock.calls[1][0].mensagem).toContain('ana@ex.com')
  })

  it('cota da IA esgotada → 429 com mensagem própria', async () => {
    const semCota = Object.assign(new Error('cota'), { name: 'IASemCota' })
    const d = deps({ provedor: { gerar: vi.fn().mockRejectedValue(semCota) } })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(429)
    expect(r.corpo.erro).toBe('sem_cota')
  })

  it('falha do provedor → 502 sem vazar detalhes internos', async () => {
    const d = deps({ provedor: { gerar: vi.fn().mockRejectedValue(new Error('sk-ant-segredo')) } })
    const r = await json(await criarHandler(d)(pedido({ acao: 'eco', entrada: { texto: 'olá' } })))
    expect(r.status).toBe(502)
    expect(r.corpo.erro).toBe('provedor')
    expect(JSON.stringify(r.corpo)).not.toContain('sk-ant')
  })
})
