import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { IAOcupada, IASemCota } from './gemini.ts'
import { comReserva, provedorOpenRouter } from './openrouter.ts'
import type { Provedor } from './provedor.ts'

const esquema = z.object({ nome: z.string() })
const pedido = { sistema: 'S', mensagem: 'PESSOAL', anonimo: 'LIMPO' }
const ok = (texto: string) => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: texto } }] }))
const falha = (status: number) => new Response(JSON.stringify({ error: { message: 'x' } }), { status })
const corpo = (f: ReturnType<typeof vi.fn>, i = 0) => JSON.parse(f.mock.calls[i][1].body)

describe('provedorOpenRouter', () => {
  it('manda só a versão sem dados pessoais e devolve o JSON', async () => {
    const f = vi.fn().mockResolvedValue(ok('```json\n{"nome":"x"}\n```'))
    expect(await provedorOpenRouter('k', ['a:free'], f).gerar(pedido, esquema)).toEqual({ nome: 'x' })
    expect(f.mock.calls[0][1].body).toContain('LIMPO')
    expect(f.mock.calls[0][1].body).not.toContain('PESSOAL')
    expect(corpo(f).model).toBe('a:free')
    expect(corpo(f).response_format.type).toBe('json_schema')
  })

  it('sem versão anônima, não manda nada', async () => {
    const f = vi.fn()
    await expect(provedorOpenRouter('k', ['a:free'], f).gerar({ sistema: 'S', mensagem: 'M' }, esquema)).rejects.toThrow()
    expect(f).not.toHaveBeenCalled()
  })

  it('nunca usa modelo pago', async () => {
    const f = vi.fn().mockResolvedValue(ok('{"nome":"x"}'))
    await provedorOpenRouter('k', ['pago/x', 'b:free'], f).gerar(pedido, esquema)
    expect(f.mock.calls.map((_, i) => corpo(f, i).model)).toEqual(['b:free'])
  })

  it('erro, formato errado ou marca de removido: tenta o próximo modelo', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(falha(404))
      .mockResolvedValueOnce(ok('{"outro":1}'))
      .mockResolvedValueOnce(ok('{"nome":"oi [removido]"}'))
      .mockResolvedValueOnce(ok('{"nome":"x"}'))
    expect(await provedorOpenRouter('k', ['a:free', 'b:free', 'c:free', 'd:free'], f).gerar(pedido, esquema)).toEqual({ nome: 'x' })
  })

  it('desliga o raciocínio, para responder mais rápido', async () => {
    const f = vi.fn().mockResolvedValue(ok('{"nome":"x"}'))
    await provedorOpenRouter('k', ['a:free'], f).gerar(pedido, esquema)
    expect(corpo(f).reasoning).toEqual({ enabled: false })
  })

  it('modelo lento: começa o próximo sem esperar o fim, usa o primeiro que responder e cancela o outro', async () => {
    let cancelado = false
    const f = vi.fn()
      .mockImplementationOnce((_u: string, o: RequestInit) => new Promise((_ok, erro) => {
        o.signal!.addEventListener('abort', () => { cancelado = true; erro(new Error('cancelado')) })
      }))
      .mockResolvedValueOnce(ok('{"nome":"rapido"}'))
    expect(await provedorOpenRouter('k', ['a:free', 'b:free', 'c:free'], f, 5).gerar(pedido, esquema)).toEqual({ nome: 'rapido' })
    expect(cancelado).toBe(true)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('primeiro responde logo: não gasta a cota dos outros', async () => {
    const f = vi.fn().mockImplementation(async () => ok('{"nome":"x"}'))
    await provedorOpenRouter('k', ['a:free', 'b:free'], f, 10).gerar(pedido, esquema)
    await new Promise((r) => setTimeout(r, 30))
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('todos em 429 = sem cota; outros erros = ocupada', async () => {
    const cota = vi.fn().mockImplementation(async () => falha(429))
    await expect(provedorOpenRouter('k', ['a:free', 'b:free'], cota).gerar(pedido, esquema)).rejects.toBeInstanceOf(IASemCota)
    const rede = vi.fn().mockRejectedValue(new Error('rede'))
    await expect(provedorOpenRouter('k', ['a:free'], rede).gerar(pedido, esquema)).rejects.toBeInstanceOf(IAOcupada)
  })
})

describe('comReserva', () => {
  const p = (gerar: Provedor['gerar']): Provedor => ({ gerar: vi.fn(gerar) as Provedor['gerar'] })
  const bom = () => p(async () => 'reserva')
  const ruim = (e: Error) => p(async () => { throw e })

  it('principal funciona: não usa a reserva', async () => {
    const r = bom()
    expect(await comReserva(p(async () => 'google'), bom(), r).gerar(pedido, esquema)).toBe('google')
    expect(r.gerar).not.toHaveBeenCalled()
  })

  it.each([new IASemCota('x'), new IAOcupada('x'), Object.assign(new Error('t'), { name: 'TimeoutError' })])('%s: usa a reserva', async (e) => {
    expect(await comReserva(ruim(e), bom(), bom()).gerar(pedido, esquema)).toBe('reserva')
  })

  it('outros erros (ex.: chave errada) não usam a reserva', async () => {
    await expect(comReserva(ruim(new Error('chave')), bom(), bom()).gerar(pedido, esquema)).rejects.toThrow('chave')
  })

  it('sem versão anônima, usa o principal com o tempo todo e nunca a reserva', async () => {
    const r = bom()
    const paciente = ruim(new IASemCota('x'))
    await expect(comReserva(bom(), paciente, r).gerar({ sistema: 'S', mensagem: 'M' }, esquema)).rejects.toBeInstanceOf(IASemCota)
    expect(r.gerar).not.toHaveBeenCalled()
  })
})
