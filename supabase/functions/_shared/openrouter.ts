import type { z } from 'zod'
import { MARCA } from './anonimizar.ts'
import { esquemaParaGemini, IAOcupada, IASemCota } from './gemini.ts'
import type { Provedor } from './provedor.ts'

/** Modelos grátis que aceitam resposta com formato fixo (catálogo de 2026-12-03). */
export const MODELOS_GRATIS = ['nvidia/nemotron-3.5-super-vl:free', 'baidu/ernie-5.5-flash-preview:free', 'particle-ai/particle-1:free']

/** Google 50 s + reserva 85 s cabem nos 150 s do Supabase. */
export const TEMPO_PRINCIPAL_MS = 50_000
const TEMPO_TOTAL_MS = 85_000
const TEMPO_POR_MODELO_MS = 45_000

type Buscar = (url: string, opcoes: RequestInit) => Promise<Response>

class FalhaModelo extends Error {
  readonly status?: number
  constructor(mensagem: string, status?: number) {
    super(mensagem)
    this.status = status
  }
}

/**
 * Reserva grátis. Duas travas: só modelos ":free", e só o texto sem dados pessoais (`pedido.anonimo`),
 * porque esses modelos podem treinar com o que recebem (ADR 0003).
 */
export function provedorOpenRouter(chave: string, modelos: string[], buscar: Buscar = fetch): Provedor {
  const gratis = modelos.filter((m) => m.endsWith(':free'))
  return {
    async gerar(pedido, esquema) {
      if (!pedido.anonimo) throw new IAOcupada('este pedido não pode ir para a reserva')
      const prazo = AbortSignal.timeout(TEMPO_TOTAL_MS)
      const falhas: unknown[] = []
      for (const modelo of gratis) {
        if (prazo.aborted) break
        try {
          const saida = await chamar(buscar, chave, modelo, pedido.sistema, pedido.anonimo, esquema, prazo)
          console.log(JSON.stringify({ reserva: modelo, ok: true }))
          return saida
        } catch (e) {
          console.warn(JSON.stringify({ reserva: modelo, erro: String(e).slice(0, 200) }))
          falhas.push(e)
        }
      }
      if (falhas.length > 0 && falhas.every((e) => e instanceof FalhaModelo && e.status === 429)) throw new IASemCota('reserva')
      throw new IAOcupada('reserva')
    },
  }
}

async function chamar(
  buscar: Buscar,
  chave: string,
  modelo: string,
  sistema: string,
  mensagem: string,
  esquema: z.ZodType,
  prazo: AbortSignal,
): Promise<unknown> {
  const formato = esquemaParaGemini(esquema)
  const r = await buscar('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.any([prazo, AbortSignal.timeout(TEMPO_POR_MODELO_MS)]),
    body: JSON.stringify({
      model: modelo,
      max_tokens: 16_000,
      messages: [
        {
          role: 'system',
          content: `${sistema}\n\n"${MARCA}" marca dados pessoais tirados de propósito: ignore, não comente e nunca escreva essa marca.\nResponda só com JSON neste formato:\n${JSON.stringify(formato)}`,
        },
        { role: 'user', content: mensagem },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: false, schema: formato } },
    }),
  })
  if (!r.ok) throw new FalhaModelo(`HTTP ${r.status}`, r.status)
  const dados = (await r.json()) as {
    error?: { code?: number }
    choices?: { finish_reason?: string; message?: { content?: string } }[]
  }
  if (dados.error) throw new FalhaModelo(`erro ${dados.error.code}`, dados.error.code)
  const escolha = dados.choices?.[0]
  if (escolha?.finish_reason !== 'stop') throw new FalhaModelo(`parou: ${escolha?.finish_reason}`)
  const texto = (escolha.message?.content ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  if (texto.includes(MARCA)) throw new FalhaModelo('resposta com a marca de removido')
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    throw new FalhaModelo('não é JSON') // sem o texto: não vai para o registro
  }
  const conferido = esquema.safeParse(json)
  if (!conferido.success) throw new FalhaModelo('formato errado')
  return conferido.data
}

const VAI_PARA_RESERVA = new Set(['IASemCota', 'IAOcupada', 'TimeoutError', 'AbortError'])

/**
 * Principal primeiro; reserva só se ele estiver sem cota, ocupado ou lento.
 * `paciente` = principal com o tempo todo, para pedidos que não podem ir para a reserva.
 */
export function comReserva(rapido: Provedor, paciente: Provedor, reserva: Provedor): Provedor {
  return {
    async gerar(pedido, esquema) {
      if (!pedido.anonimo) return paciente.gerar(pedido, esquema)
      try {
        return await rapido.gerar(pedido, esquema)
      } catch (e) {
        if (!VAI_PARA_RESERVA.has((e as Error)?.name)) throw e
        return reserva.gerar(pedido, esquema)
      }
    },
  }
}
