import { describe, expect, it } from 'vitest'
import { acharSegredos } from './segredos.ts'

// Chaves falsas montadas em partes, para este arquivo não parecer ter segredo de verdade.
const anthropic = 'sk-ant-' + 'api03-' + 'a'.repeat(40)
const openai = 'sk-' + 'proj-' + 'b'.repeat(40)
const google = 'AI' + 'za' + 'C'.repeat(35)

function jwt(payload: object): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.${'x'.repeat(43)}`
}

describe('acharSegredos', () => {
  it('não acusa nada em código comum', () => {
    expect(acharSegredos('const x = "sk-"; fetch("/api/avaliar")')).toEqual([])
  })

  it.each([
    ['anthropic', anthropic],
    ['openai', openai],
    ['google', google],
  ])('acha chave %s', (tipo, chave) => {
    const achados = acharSegredos(`var k="${chave}";`)
    expect(achados).toHaveLength(1)
    expect(achados[0].tipo).toBe(tipo)
  })

  it('acha a chave service_role do Supabase (JWT com role service_role)', () => {
    const achados = acharSegredos(`createClient(url, "${jwt({ role: 'service_role' })}")`)
    expect(achados.map((a) => a.tipo)).toEqual(['supabase-service-role'])
  })

  it('permite a chave anon do Supabase (é pública por desenho)', () => {
    expect(acharSegredos(`createClient(url, "${jwt({ role: 'anon' })}")`)).toEqual([])
  })

  it('acha nomes de variáveis de chave de IA vazando para o navegador', () => {
    const achados = acharSegredos('const k = import.meta.env.VITE_ANTHROPIC_API_KEY')
    expect(achados.map((a) => a.tipo)).toEqual(['nome-de-variavel'])
  })

  it('não mostra a chave inteira no achado (só um trecho mascarado)', () => {
    const [achado] = acharSegredos(`"${anthropic}"`)
    expect(achado.trecho).not.toContain(anthropic)
    expect(achado.trecho.startsWith('sk-ant-')).toBe(true)
  })
})
