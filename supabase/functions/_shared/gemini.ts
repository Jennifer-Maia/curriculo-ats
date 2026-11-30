import type { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { z } from 'zod'
import type { Provedor } from './provedor.ts'

/** Só a parte do cliente Google que usamos (para testar com um falso). */
export type ClienteGemini = { models: Pick<GoogleGenAI['models'], 'generateContent'> }

// Campos de JSON Schema que o Gemini aceita (responseJsonSchema). O resto é removido;
// regras como tamanho mínimo continuam valendo porque o handler valida com o zod depois.
const PERMITIDOS = new Set([
  '$id', '$defs', '$ref', '$anchor', 'type', 'format', 'title', 'description', 'enum',
  'items', 'prefixItems', 'minItems', 'maxItems', 'minimum', 'maximum', 'anyOf', 'oneOf',
  'properties', 'additionalProperties', 'required',
])
// Nestes, as chaves são nomes (de campos/definições), não palavras do JSON Schema.
const MAPAS = new Set(['properties', '$defs'])

function limpar(no: unknown): unknown {
  if (Array.isArray(no)) return no.map(limpar)
  if (no === null || typeof no !== 'object') return no
  const saida: Record<string, unknown> = {}
  for (const [chave, valor] of Object.entries(no)) {
    if (!PERMITIDOS.has(chave)) continue
    saida[chave] = MAPAS.has(chave)
      ? Object.fromEntries(Object.entries(valor as object).map(([k, v]) => [k, limpar(v)]))
      : limpar(valor)
  }
  return saida
}

export function esquemaParaGemini(esquema: z.ZodType): unknown {
  return limpar(z.toJSONSchema(esquema, { io: 'output', unrepresentable: 'any' }))
}

const NIVEL: Record<'baixo' | 'medio' | 'alto', ThinkingLevel> = {
  baixo: 'LOW' as ThinkingLevel,
  medio: 'MEDIUM' as ThinkingLevel,
  alto: 'HIGH' as ThinkingLevel,
}

/** Desiste antes do limite de 150 s do Supabase, para o app receber uma mensagem clara. */
export const TEMPO_MAXIMO_MS = 110_000

/** Provedor Gemini (Google AI Studio): resposta em JSON no formato do esquema. */
export function provedorGemini(cliente: ClienteGemini, modelo: string): Provedor {
  return {
    async gerar(pedido, esquema) {
      const resposta = await cliente.models.generateContent({
        model: modelo,
        contents: pedido.mensagem,
        config: {
          systemInstruction: pedido.sistema,
          responseMimeType: 'application/json',
          responseJsonSchema: esquemaParaGemini(esquema),
          abortSignal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
          ...(pedido.esforco ? { thinkingConfig: { thinkingLevel: NIVEL[pedido.esforco] } } : {}),
        },
      })
      const fim = resposta.candidates?.[0]?.finishReason
      if (fim === 'MAX_TOKENS') throw new Error('Resposta da IA cortada (MAX_TOKENS).')
      if (fim && fim !== 'STOP') throw new Error(`A IA não respondeu (${fim}).`)
      if (!resposta.text) throw new Error('Resposta da IA vazia.')
      return JSON.parse(resposta.text)
    },
  }
}
