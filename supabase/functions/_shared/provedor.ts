import type { z } from 'zod'

/** O que vai para a IA: instruções fixas (sistema) + o conteúdo do pedido. */
export type Pedido = { sistema: string; mensagem: string }

/**
 * Interface única de provedor de IA (ADR 0001): trocar Claude por outro provedor
 * é escrever outra implementação disto, sem mexer no resto.
 * Deve devolver JSON no formato do esquema (o handler valida de novo).
 */
export interface Provedor {
  gerar<T>(pedido: Pedido, esquema: z.ZodType<T>): Promise<unknown>
}
