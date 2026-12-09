/** Cliente MCP mínimo, usado pelas fontes de vagas sugeridas (Sólides e Gupy). */

export interface Mcp {
  chamar(ferramenta: string, args: Record<string, unknown>): Promise<unknown>
}

/** Corpo da resposta (JSON ou SSE) → o JSON que a ferramenta devolveu como texto. */
export function lerRespostaMcp(corpo: string): unknown {
  const t = corpo.trim()
  const json = t.startsWith('{')
    ? t
    : t
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('')
  const msg = JSON.parse(json) as {
    result?: { content?: { type: string; text?: string }[]; isError?: boolean }
    error?: { message?: string }
  }
  if (msg.error) throw new Error(msg.error.message ?? 'erro no MCP')
  const texto = msg.result?.content?.find((c) => c.type === 'text')?.text
  if (texto === undefined || msg.result?.isError) throw new Error(texto ?? 'resposta vazia do MCP')
  return JSON.parse(texto)
}

/** Cliente MCP mínimo (HTTP "streamable"): abre a sessão na primeira chamada. */
export function clienteMcp(url: string, fazerFetch: typeof fetch = fetch): Mcp {
  let sessao: Promise<string | null> | null = null
  let proximoId = 1

  const enviar = (corpo: object, idSessao: string | null) =>
    fazerFetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(idSessao ? { 'mcp-session-id': idSessao } : {}),
      },
      body: JSON.stringify(corpo),
    })

  async function abrir(): Promise<string | null> {
    const r = await enviar(
      {
        jsonrpc: '2.0',
        id: proximoId++,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'curriculo-ats', version: '1' } },
      },
      null,
    )
    if (!r.ok) throw new Error(`MCP initialize ${r.status}`)
    const id = r.headers.get('mcp-session-id')
    await r.body?.cancel()
    await enviar({ jsonrpc: '2.0', method: 'notifications/initialized' }, id).then((x) => x.body?.cancel())
    return id
  }

  return {
    async chamar(ferramenta, args) {
      sessao ??= abrir()
      const id = await sessao
      const r = await enviar(
        { jsonrpc: '2.0', id: proximoId++, method: 'tools/call', params: { name: ferramenta, arguments: args } },
        id,
      )
      if (!r.ok) throw new Error(`MCP ${ferramenta} ${r.status}`)
      return lerRespostaMcp(await r.text())
    },
  }
}
