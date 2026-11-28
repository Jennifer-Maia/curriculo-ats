/**
 * Procura chaves de IA (e a chave service_role do Supabase) em texto — usado no código já
 * compilado para o navegador. Função pura: sem disco, sem rede.
 */
export type Achado = { tipo: string; trecho: string; posicao: number }

const PADROES: { tipo: string; regex: RegExp }[] = [
  { tipo: 'anthropic', regex: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  // OpenAI: sk-... ou sk-proj-...; exclui sk-ant- (já coberto acima).
  { tipo: 'openai', regex: /sk-(?!ant-)(?:proj-)?[A-Za-z0-9_-]{32,}/g },
  { tipo: 'google', regex: /AIza[0-9A-Za-z_-]{35}/g },
  {
    tipo: 'nome-de-variavel',
    regex: /\b[A-Z0-9_]*(?:ANTHROPIC|OPENAI|GEMINI|SERVICE_ROLE)[A-Z0-9_]*KEY\b/g,
  },
]

const JWT = /eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g

function mascarar(valor: string): string {
  return valor.length <= 12 ? valor : `${valor.slice(0, 7)}…(${valor.length} caracteres)`
}

function papelDoJwt(payloadB64: string): string | null {
  try {
    const json = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    return typeof json?.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

export function acharSegredos(texto: string): Achado[] {
  const achados: Achado[] = []
  for (const { tipo, regex } of PADROES) {
    for (const m of texto.matchAll(regex)) {
      const trecho = tipo === 'nome-de-variavel' ? m[0] : mascarar(m[0])
      achados.push({ tipo, trecho, posicao: m.index ?? 0 })
    }
  }
  for (const m of texto.matchAll(JWT)) {
    if (papelDoJwt(m[1]) === 'service_role') {
      achados.push({ tipo: 'supabase-service-role', trecho: mascarar(m[0]), posicao: m.index ?? 0 })
    }
  }
  return achados.sort((a, b) => a.posicao - b.posicao)
}
