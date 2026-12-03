import type { z } from 'zod'
import type { Pedido } from './provedor.ts'

/** Uma ação de IA (ex.: extrair-cv): esquema de entrada, esquema de saída e como montar o pedido. */
export type Acao<E, S> = {
  entrada: z.ZodType<E>
  saida: z.ZodType<S>
  montar(entrada: E): Pedido
  /** Funciona sem dados pessoais, então pode usar a IA reserva. Padrão: não pode. */
  podeReserva?: true
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Acoes = Record<string, Acao<any, any>>
