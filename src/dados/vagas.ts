import type { SupabaseClient } from '@supabase/supabase-js'
import type { VagaExtraida } from '../dominio/tipos'

export type NovaVagaDados = VagaExtraida & { texto: string; link: string }

/** Onde as vagas ficam guardadas (nos testes, uma versão falsa). */
export interface RepositorioVagas {
  /** Salva e devolve o id da vaga. */
  criar(vaga: NovaVagaDados): Promise<string>
}

/** Tabela vagas (o RLS garante que cada um só vê as suas). */
export function repositorioVagasSupabase(supabase: SupabaseClient): RepositorioVagas {
  return {
    async criar(v) {
      const { data, error } = await supabase
        .from('vagas')
        .insert({
          cargo: v.cargo,
          empresa: v.empresa,
          link: v.link || null,
          texto: v.texto,
          modelo: v.modelo,
          requisitos: { obrigatorios: v.obrigatorios, desejaveis: v.desejaveis },
          palavras_chave: v.palavrasChave,
          valores: v.valores,
        })
        .select('id')
        .single()
      if (error) throw error
      return data.id as string
    },
  }
}
