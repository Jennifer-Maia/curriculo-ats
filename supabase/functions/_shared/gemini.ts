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

/** Os modelos tentados estavam sobrecarregados (comum no plano grátis). */
export class IAOcupada extends Error {
  constructor(causa: unknown) {
    super(`IA sobrecarregada: ${String(causa)}`)
    this.name = 'IAOcupada'
  }
}

/** Todos os modelos tentados recusaram por cota/limite (429): repetir na hora não adianta. */
export class IASemCota extends Error {
  constructor(causa: unknown) {
    super(`IA sem cota: ${String(causa)}`)
    this.name = 'IASemCota'
  }
}

/** 429 (cota/limite), 500 e 503 (sobrecarga) costumam passar sozinhos: vale tentar outro modelo. */
function ehSobrecarga(e: unknown): boolean {
  const status = (e as { status?: unknown })?.status
  return status === 429 || status === 500 || status === 503
}

/** Quantas vezes percorre a lista de modelos quando o problema é sobrecarga. */
const VOLTAS = 3

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/**
 * Provedor Gemini (Google AI Studio): resposta em JSON no formato do esquema.
 * `modelos`: o principal primeiro, depois os reservas (usados só se o anterior estiver sobrecarregado).
 */
export function provedorGemini(
  cliente: ClienteGemini,
  modelos: string | string[],
  opcoes: { esperaMs?: number; voltas?: number; tempoMs?: number } = {},
): Provedor {
  const lista = Array.isArray(modelos) ? modelos : [modelos]
  const esperaMs = opcoes.esperaMs ?? 1500
  return {
    async gerar(pedido, esquema) {
      const prazo = AbortSignal.timeout(opcoes.tempoMs ?? TEMPO_MAXIMO_MS)
      let ultimoErro: unknown
      let pendentes = lista
      for (let volta = 0; volta < (opcoes.voltas ?? VOLTAS) && pendentes.length > 0; volta++) {
        const tentarDeNovo: string[] = []
        for (const [i, modelo] of pendentes.entries()) {
          if (volta > 0 || i > 0) await esperar(esperaMs * 2 ** volta)
          try {
            return await gerarCom(cliente, modelo, pedido, esquema, prazo)
          } catch (e) {
            if (!ehSobrecarga(e)) throw e
            const status = (e as { status?: number }).status
            console.warn(JSON.stringify({ modelo, volta, status, erro: String(e).slice(0, 500) }))
            // Cota esgotada (429) não volta em segundos; sobrecarga (500/503) pode voltar.
            if (status !== 429) {
              tentarDeNovo.push(modelo)
              ultimoErro = e
            } else ultimoErro ??= e
          }
        }
        pendentes = tentarDeNovo
      }
      if ((ultimoErro as { status?: number })?.status === 429) throw new IASemCota(ultimoErro)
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
