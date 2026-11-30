import type { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { z } from 'zod'
import type { Pedido, Provedor } from './provedor.ts'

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

/** Todos os modelos tentados estavam sobrecarregados ou sem cota (comum no plano grátis). */
export class IAOcupada extends Error {
  constructor(causa: unknown) {
    super(`IA sobrecarregada: ${String(causa)}`)
    this.name = 'IAOcupada'
  }
}

/** 429 (cota/limite), 500 e 503 (sobrecarga) costumam passar sozinhos: vale tentar outro modelo. */
function ehSobrecarga(e: unknown): boolean {
  const status = (e as { status?: unknown })?.status
  return status === 429 || status === 500 || status === 503
}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/**
 * Provedor Gemini (Google AI Studio): resposta em JSON no formato do esquema.
 * `modelos`: o principal primeiro, depois os reservas (usados só se o anterior estiver sobrecarregado).
 */
export function provedorGemini(
  cliente: ClienteGemini,
  modelos: string | string[],
  opcoes: { esperaMs?: number } = {},
): Provedor {
  const lista = Array.isArray(modelos) ? modelos : [modelos]
  const esperaMs = opcoes.esperaMs ?? 1500
  return {
    async gerar(pedido, esquema) {
      const prazo = AbortSignal.timeout(TEMPO_MAXIMO_MS)
      let ultimoErro: unknown
      for (const [i, modelo] of lista.entries()) {
        if (i > 0) await esperar(esperaMs)
        try {
          return await gerarCom(cliente, modelo, pedido, esquema, prazo)
        } catch (e) {
          if (!ehSobrecarga(e)) throw e
          console.warn(JSON.stringify({ modelo, sobrecarregado: (e as { status?: number }).status }))
          ultimoErro = e
        }
      }
      throw new IAOcupada(ultimoErro)
    },
  }
}

async function gerarCom(
  cliente: ClienteGemini,
  modelo: string,
  pedido: Pedido,
  esquema: z.ZodType,
  prazo: AbortSignal,
): Promise<unknown> {
  const resposta = await cliente.models.generateContent({
    model: modelo,
    contents: pedido.mensagem,
    config: {
      systemInstruction: pedido.sistema,
      responseMimeType: 'application/json',
      responseJsonSchema: esquemaParaGemini(esquema),
      abortSignal: prazo,
      ...(pedido.esforco ? { thinkingConfig: { thinkingLevel: NIVEL[pedido.esforco] } } : {}),
    },
  })
  const fim = resposta.candidates?.[0]?.finishReason
  if (fim === 'MAX_TOKENS') throw new Error('Resposta da IA cortada (MAX_TOKENS).')
  if (fim && fim !== 'STOP') throw new Error(`A IA não respondeu (${fim}).`)
  if (!resposta.text) throw new Error('Resposta da IA vazia.')
  return JSON.parse(resposta.text)
}
