import type { SupabaseClient } from '@supabase/supabase-js'
import { PREFERENCIAS_VAZIAS, type Preferencias } from '../dominio/preferencias'
import type { ModeloTrabalho } from '../dominio/tipos'

export interface RepositorioPreferencias {
  /** Devolve as preferências salvas (vazias se nunca salvou). */
  carregar(): Promise<Preferencias>
  salvar(p: Preferencias): Promise<void>
}

type Linha = {
  areas_alvo: string[]
  modelo_trabalho: ModeloTrabalho[]
  salario_min: number | string | null
  salario_max: number | string | null
  locais: string[]
}

const numero = (v: number | string | null) => (v === null ? null : Number(v))

/** Tabela preferencias (uma linha por pessoa; o RLS garante que cada um só vê a sua). */
export function repositorioPreferenciasSupabase(supabase: SupabaseClient): RepositorioPreferencias {
  return {
    async carregar() {
      const { data, error } = await supabase
        .from('preferencias')
        .select('areas_alvo, modelo_trabalho, salario_min, salario_max, locais')
        .maybeSingle<Linha>()
      if (error) throw error
      if (!data) return PREFERENCIAS_VAZIAS
      return {
        areasAlvo: data.areas_alvo,
        modelos: data.modelo_trabalho,
        salarioMin: numero(data.salario_min),
        salarioMax: numero(data.salario_max),
        locais: data.locais,
      }
    },
    async salvar(p) {
      const { error } = await supabase.from('preferencias').upsert(
        {
          areas_alvo: p.areasAlvo,
          modelo_trabalho: p.modelos,
          salario_min: p.salarioMin,
          salario_max: p.salarioMax,
          locais: p.locais,
        },
        { onConflict: 'user_id' },
      )
      if (error) throw error
    },
  }
}
