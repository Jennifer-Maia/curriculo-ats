import { describe, expect, it, vi } from 'vitest'
import { buscadorVagaSupabase, clienteIASupabase, ErroIA, type FuncoesSupabase } from './cliente'

function funcoes(resposta: { data: unknown; error: unknown }): FuncoesSupabase {
  return { invoke: vi.fn().mockResolvedValue(resposta) } as unknown as FuncoesSupabase
}

describe('clienteIASupabase', () => {
  it('chama a função "ia" com ação e entrada e devolve o resultado', async () => {
    const f = funcoes({ data: { resultado: { ok: 1 } }, error: null })
    const r = await clienteIASupabase(f).chamar('extrair-cv', { texto: 'x' })
    expect(r).toEqual({ ok: 1 })
    expect(f.invoke).toHaveBeenCalledWith('ia', { body: { acao: 'extrair-cv', entrada: { texto: 'x' } } })
  })

  it('erro HTTP da função vira ErroIA com a mensagem do servidor', async () => {
    const corpo = { erro: 'limite', mensagem: 'Você chegou ao limite de usos de IA de hoje.' }
    const f = funcoes({
      data: null,
      error: { context: new Response(JSON.stringify(corpo), { status: 429 }) },
    })
    const erro = await clienteIASupabase(f).chamar('extrair-cv', {}).catch((e) => e)
    expect(erro).toBeInstanceOf(ErroIA)
    expect(erro).toMatchObject({ codigo: 'limite', message: corpo.mensagem })
  })

  it('servidor estourou o tempo (sem JSON) vira aviso de demora, não de conexão', async () => {
    const f = funcoes({ data: null, error: { context: new Response('timeout', { status: 546 }) } })
    const erro = (await clienteIASupabase(f).chamar('extrair-cv', {}).catch((e) => e)) as ErroIA
    expect(erro).toMatchObject({ codigo: 'demorou' })
    expect(erro.message).toMatch(/demorou/)
  })

  it('falha de rede vira ErroIA genérico', async () => {
    const f = funcoes({ data: null, error: new Error('Failed to fetch') })
    const erro = (await clienteIASupabase(f).chamar('extrair-cv', {}).catch((e) => e)) as ErroIA
    expect(erro).toBeInstanceOf(ErroIA)
    expect(erro.message).toMatch(/conexão/)
  })
})

describe('buscadorVagaSupabase', () => {
  it('chama a função "buscar-vaga" com o link e devolve o resultado', async () => {
    const vaga = { cargo: 'C', empresa: 'E', texto: 'T', link: 'https://www.linkedin.com/jobs/view/1/' }
    const f = funcoes({ data: { resultado: vaga }, error: null })
    expect(await buscadorVagaSupabase(f).buscar('https://lnkd.in/x')).toEqual(vaga)
    expect(f.invoke).toHaveBeenCalledWith('buscar-vaga', { body: { link: 'https://lnkd.in/x' } })
  })

  it('erro da função vira ErroIA com a mensagem do servidor', async () => {
    const corpo = { erro: 'nao_encontrou', mensagem: 'Não deu para buscar essa vaga.' }
    const f = funcoes({ data: null, error: { context: new Response(JSON.stringify(corpo), { status: 502 }) } })
    const erro = await buscadorVagaSupabase(f).buscar('https://x').catch((e) => e)
    expect(erro).toMatchObject({ codigo: 'nao_encontrou', message: corpo.mensagem })
  })
})
