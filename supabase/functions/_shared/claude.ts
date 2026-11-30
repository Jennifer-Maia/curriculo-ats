import type Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import type { Provedor } from './provedor.ts'

/** Só a parte do cliente Anthropic que usamos (para testar com um falso). */
export type ClienteClaude = { messages: Pick<Anthropic['messages'], 'parse'> }

/** Provedor Claude: resposta em JSON garantida pelo esquema (structured outputs). */
export function provedorClaude(cliente: ClienteClaude, modelo: string): Provedor {
  return {
    async gerar(pedido, esquema) {
      const resposta = await cliente.messages.parse({
        model: modelo,
        max_tokens: 16000,
        system: pedido.sistema,
        messages: [{ role: 'user', content: pedido.mensagem }],
        output_config: {
          format: zodOutputFormat(esquema),
          ...(pedido.esforco ? { effort: ({ baixo: 'low', medio: 'medium', alto: 'high' } as const)[pedido.esforco] } : {}),
        },
      })
      if (resposta.stop_reason === 'refusal') throw new Error('A IA recusou o pedido.')
      if (resposta.stop_reason === 'max_tokens') throw new Error('Resposta da IA cortada (max_tokens).')
      return resposta.parsed_output
    },
  }
}
