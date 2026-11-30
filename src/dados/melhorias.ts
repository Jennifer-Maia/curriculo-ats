import type { SupabaseClient } from '@supabase/supabase-js'
import type { Melhoria } from '../dominio/melhorar'

/** Rodada de "Melhorar CV base" (spec 0002). Itens ganham id local (índice) para a tela. */
export type RodadaMelhorias = { id: string; itens: Melhoria[] }

export interface RepositorioMelhorias {
  /** A rodada mais recente, se houver. */
  carregar(): Promise<RodadaMelhorias | null>
  criar(itens: Melhoria[]): Promise<RodadaMelhorias>
  /** Grava a lista inteira (simples: é pequena, até 12 itens). */
  atualizar(id: string, itens: Melhoria[]): Promise<void>
}

const comIds = (itens: Melhoria[]) => itens.map((m, i) => ({ ...m, id: m.id ?? `m${i}` }))

/** Tabela melhorias_cv (o RLS garante que cada um só vê as suas). */
export function repositorioMelhoriasSupabase(supabase: SupabaseClient): RepositorioMelhorias {
  return {
    async carregar() {
      const { data, error } = await supabase
        .from('melhorias_cv')
        .select('id, itens')
        .order('criado_em', { ascending: false })
        .limit(1)
        .maybeSingle<{ id: string; itens: Melhoria[] }>()
      if (error) throw error
      return data ? { id: data.id, itens: comIds(data.itens) } : null
    },
    async criar(itens) {
      const comId = comIds(itens)
      const { data, error } = await supabase.from('melhorias_cv').insert({ itens: comId }).select('id').single()
      if (error) throw error
      return { id: data.id as string, itens: comId }
    },
    async atualizar(id, itens) {
      const { error } = await supabase.from('melhorias_cv').update({ itens }).eq('id', id)
      if (error) throw error
    },
  }
}
