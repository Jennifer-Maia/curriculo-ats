import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { esquemaParaGemini, provedorGemini, type ClienteGemini } from './gemini.ts'

const esquema = z.object({ nome: z.string().min(1), idade: z.number().int().optional() })

function cliente(resposta: object): ClienteGemini {
  return {
    models: { generateContent: vi.fn().mockResolvedValue(resposta) },
  } as unknown as ClienteGemini
}

describe('esquemaParaGemini', () => {
  it('gera JSON Schema só com campos que o Gemini aceita', () => {
    const js = esquemaParaGemini(esquema) as Record<string, unknown>
    expect(js.$schema).toBeUndefined()
    expect(js.type).toBe('object')
    expect(js.required).toEqual(['nome'])
    const props = js.properties as Record<string, Record<string, unknown>>
    expect(props.nome).toEqual({ type: 'string' }) // minLength sai (o handler valida depois)
    expect(props.idade.type).toBe('integer')
  })
})

describe('provedorGemini', () => {
  it('manda instruções, mensagem e esquema e devolve o JSON da resposta', async () => {
    const c = cliente({ text: '{"nome":"Ana"}', candidates: [{ finishReason: 'STOP' }] })
    const saida = await provedorGemini(c, 'gemini-x').gerar({ sistema: 'S', mensagem: 'M' }, esquema)
    expect(saida).toEqual({ nome: 'Ana' })
    const args = vi.mocked(c.models.generateContent).mock.calls[0][0]
    expect(args.model).toBe('gemini-x')
    expect(args.contents).toBe('M')
    expect(args.config?.systemInstruction).toBe('S')
    expect(args.config?.responseMimeType).toBe('application/json')
    expect(args.config?.responseJsonSchema).toEqual(esquemaParaGemini(esquema))
    expect(args.config?.abortSignal).toBeInstanceOf(AbortSignal)
  })

  it('esforço baixo vira pouco raciocínio (resposta mais rápida)', async () => {
    const c = cliente({ text: '{"nome":"Ana"}', candidates: [{ finishReason: 'STOP' }] })
    await provedorGemini(c, 'g').gerar({ sistema: 'S', mensagem: 'M', esforco: 'baixo' }, esquema)
    const args = vi.mocked(c.models.generateContent).mock.calls[0][0]
    expect(args.config?.thinkingConfig?.thinkingLevel).toBe('LOW')
  })

  it('resposta cortada vira erro', async () => {
    const c = cliente({ text: '{"nom', candidates: [{ finishReason: 'MAX_TOKENS' }] })
    await expect(
      provedorGemini(c, 'g').gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow(/cortada/)
  })

  it('bloqueio (segurança etc.) vira erro', async () => {
    const c = cliente({ text: undefined, candidates: [{ finishReason: 'SAFETY' }] })
    await expect(
      provedorGemini(c, 'g').gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow(/SAFETY/)
  })

  it('texto que não é JSON vira erro', async () => {
    const c = cliente({ text: 'oi', candidates: [{ finishReason: 'STOP' }] })
    await expect(
      provedorGemini(c, 'g').gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow()
  })

  it('modelo sobrecarregado (503): tenta o modelo reserva', async () => {
    const ocupado = Object.assign(new Error('high demand'), { status: 503 })
    const gerar = vi
      .fn()
      .mockRejectedValueOnce(ocupado)
      .mockResolvedValueOnce({ text: '{"nome":"Ana"}', candidates: [{ finishReason: 'STOP' }] })
    const c = { models: { generateContent: gerar } } as unknown as ClienteGemini
    const saida = await provedorGemini(c, ['principal', 'reserva'], { esperaMs: 0 }).gerar(
      { sistema: 'S', mensagem: 'M' },
      esquema,
    )
    expect(saida).toEqual({ nome: 'Ana' })
    expect(gerar.mock.calls.map((ch) => ch[0].model)).toEqual(['principal', 'reserva'])
  })

  it('erro que não é de sobrecarga (ex.: chave inválida) não tenta outro modelo', async () => {
    const chave = Object.assign(new Error('API key not valid'), { status: 400 })
    const gerar = vi.fn().mockRejectedValue(chave)
    const c = { models: { generateContent: gerar } } as unknown as ClienteGemini
    await expect(
      provedorGemini(c, ['a', 'b'], { esperaMs: 0 }).gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow('API key')
    expect(gerar).toHaveBeenCalledTimes(1)
  })

  it('503 em todos: dá mais uma volta na lista antes de desistir', async () => {
    const ocupado = Object.assign(new Error('high demand'), { status: 503 })
    const gerar = vi
      .fn()
      .mockRejectedValueOnce(ocupado)
      .mockRejectedValueOnce(ocupado)
      .mockResolvedValueOnce({ text: '{"nome":"Ana"}', candidates: [{ finishReason: 'STOP' }] })
    const c = { models: { generateContent: gerar } } as unknown as ClienteGemini
    const saida = await provedorGemini(c, ['a', 'b'], { esperaMs: 0 }).gerar({ sistema: 'S', mensagem: 'M' }, esquema)
    expect(saida).toEqual({ nome: 'Ana' })
    expect(gerar.mock.calls.map((ch) => ch[0].model)).toEqual(['a', 'b', 'a'])
  })

  it('429 não é repetido e todos em 429 vira erro de cota', async () => {
    const cota = Object.assign(new Error('quota'), { status: 429 })
    const gerar = vi.fn().mockRejectedValue(cota)
    const c = { models: { generateContent: gerar } } as unknown as ClienteGemini
    const erro = await provedorGemini(c, ['a', 'b'], { esperaMs: 0 })
      .gerar({ sistema: 'S', mensagem: 'M' }, esquema)
      .catch((e) => e)
    expect((erro as Error).name).toBe('IASemCota')
    expect(gerar).toHaveBeenCalledTimes(2)
  })

  it('503 em todos, sempre: erro de IA ocupada depois de 3 voltas', async () => {
    const ocupado = Object.assign(new Error('high demand'), { status: 503 })
    const gerar = vi.fn().mockRejectedValue(ocupado)
    const c = { models: { generateContent: gerar } } as unknown as ClienteGemini
    const erro = await provedorGemini(c, ['a', 'b'], { esperaMs: 0 })
      .gerar({ sistema: 'S', mensagem: 'M' }, esquema)
      .catch((e) => e)
    expect((erro as Error).name).toBe('IAOcupada')
    expect(gerar).toHaveBeenCalledTimes(6)
  })
})
