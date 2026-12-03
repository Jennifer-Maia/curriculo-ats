import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { repositorioCandidaturasSupabase } from './candidaturas'

/** Supabase falso: `existente` = candidatura que a vaga já tem. */
function falso(existente: { id: string } | null) {
  const insert = vi.fn()
  const update = vi.fn()
  const linha = { id: 'c1', vaga_id: 'v1', versao_id: null, data: '2026-12-03', status: 'candidatei' }
  const cadeia: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order', 'limit']) cadeia[m] = () => cadeia
  cadeia.in = async () => ({ data: [], error: null })
  cadeia.maybeSingle = async () => ({ data: existente, error: null })
  cadeia.single = async () => ({ data: linha, error: null })
  cadeia.insert = (x: unknown) => (insert(x), cadeia)
  cadeia.update = (x: unknown) => (update(x), cadeia)
  return { insert, update, repo: repositorioCandidaturasSupabase({ from: () => cadeia } as unknown as SupabaseClient) }
}

describe('repositório de candidaturas', () => {
  it('registrar vaga já salva atualiza a mesma linha, com data e versão', async () => {
    const f = falso({ id: 'c1' })
    await f.repo.registrar('v1', 'ver1')
    expect(f.insert).not.toHaveBeenCalled()
    expect(f.update).toHaveBeenCalledWith({ versao_id: 'ver1', status: 'candidatei', data: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
  })

  it('marcar vaga sem candidatura cria a linha; com candidatura não mexe em data nem versão', async () => {
    const nova = falso(null)
    await nova.repo.marcar('v1', 'salva')
    expect(nova.insert).toHaveBeenCalledWith({ vaga_id: 'v1', status: 'salva' })
    const velha = falso({ id: 'c1' })
    await velha.repo.marcar('v1', 'desisti')
    expect(velha.update).toHaveBeenCalledWith({ status: 'desisti' })
  })
})
