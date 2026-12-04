import type { SupabaseClient } from '@supabase/supabase-js'

/** Erro de IA já com mensagem para mostrar na tela. */
export class ErroIA extends Error {
  readonly codigo: string
  constructor(codigo: string, mensagem: string) {
    super(mensagem)
    this.name = 'ErroIA'
    this.codigo = codigo
  }
}

/** O que as telas usam para pedir algo à IA (nos testes, uma versão falsa). */
export interface ClienteIA {
  chamar<T>(acao: string, entrada: unknown): Promise<T>
}

export type FuncoesSupabase = Pick<SupabaseClient['functions'], 'invoke'>

/** Lê o corpo de erro da função ({ erro, mensagem }), se houver. */
export async function lerErro(error: unknown): Promise<ErroIA> {
  const contexto = (error as { context?: unknown })?.context
  if (contexto instanceof Response) {
    try {
      const corpo = (await contexto.json()) as { erro?: string; mensagem?: string }
      if (corpo?.mensagem) return new ErroIA(corpo.erro ?? 'erro', corpo.mensagem)
    } catch {
      /* corpo não era JSON: segue abaixo */
    }
    if ([504, 546].includes(contexto.status)) {
      return new ErroIA('demorou', 'A IA demorou demais para responder. Tente de novo em instantes.')
    }
    return new ErroIA('servidor', 'O servidor da IA teve um problema. Tente de novo em instantes.')
  }
  return new ErroIA('rede', 'Não deu para falar com a IA. Confira sua conexão e tente de novo.')
}

/** Cliente da função "ia" do Supabase (o token de login vai junto automaticamente). */
export function clienteIASupabase(funcoes: FuncoesSupabase): ClienteIA {
  return {
    async chamar<T>(acao: string, entrada: unknown): Promise<T> {
      const { data, error } = await funcoes.invoke('ia', { body: { acao, entrada } })
      if (error) throw await lerErro(error)
      return (data as { resultado: T }).resultado
    },
  }
}

/** Vaga trazida pelo link (função "buscar-vaga", spec 0003). */
export type VagaBuscada = { cargo: string; empresa: string; texto: string; link: string }

export interface BuscadorVaga {
  buscar(link: string): Promise<VagaBuscada>
}

/** Cliente da função "buscar-vaga" do Supabase (sem IA; erros viram ErroIA com a mensagem do servidor). */
export function buscadorVagaSupabase(funcoes: FuncoesSupabase): BuscadorVaga {
  return {
    async buscar(link: string): Promise<VagaBuscada> {
      const { data, error } = await funcoes.invoke('buscar-vaga', { body: { link } })
      if (error) throw await lerErro(error)
      return (data as { resultado: VagaBuscada }).resultado
    },
  }
}

/** Link que a função "buscar-vaga" aceita (LinkedIn ou o encurtador lnkd.in). */
export function ehLinkLinkedIn(link: string): boolean {
  try {
    const { hostname, protocol } = new URL(link.trim())
    if (protocol !== 'https:' && protocol !== 'http:') return false
    return hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com') || hostname === 'lnkd.in'
  } catch {
    return false
  }
}
