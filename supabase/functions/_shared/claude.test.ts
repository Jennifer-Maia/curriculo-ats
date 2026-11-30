import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { provedorClaude, type ClienteClaude } from './claude.ts'

const esquema = z.object({ nome: z.string() })

function cliente(resposta: object): ClienteClaude {
  return { messages: { parse: vi.fn().mockResolvedValue(resposta) } } as unknown as ClienteClaude
}

describe('provedorClaude', () => {
  it('envia sistema + mensagem com o modelo escolhido e devolve o JSON lido', async () => {
    const c = cliente({ stop_reason: 'end_turn', parsed_output: { nome: 'Ana' } })
    const saida = await provedorClaude(c, 'claude-opus-5-5').gerar(
      { sistema: 'S', mensagem: 'M' },
      esquema,
    )
    expect(saida).toEqual({ nome: 'Ana' })
    const args = vi.mocked(c.messages.parse).mock.calls[0][0]
    expect(args.model).toBe('claude-opus-5-5')
    expect(args.system).toBe('S')
    expect(args.messages).toEqual([{ role: 'user', content: 'M' }])
    expect(args.output_config?.format).toBeDefined()
  })

  it('recusa da IA vira erro', async () => {
    const c = cliente({ stop_reason: 'refusal', parsed_output: null })
    await expect(
      provedorClaude(c, 'm').gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow(/recus/)
  })

  it('resposta cortada (max_tokens) vira erro', async () => {
    const c = cliente({ stop_reason: 'max_tokens', parsed_output: null })
    await expect(
      provedorClaude(c, 'm').gerar({ sistema: 'S', mensagem: 'M' }, esquema),
    ).rejects.toThrow(/cortada/)
  })
})
