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
})
