import type { SupabaseClient } from '@supabase/supabase-js'
import type { RequisitoConferido } from '../dominio/requisitos'

/** Resultado de "Requisitos × experiência" de cada vaga (tabela requisitos_evidencias). */
export interface RepositorioEvidencias {
  carregar(idVaga: string): Promise<RequisitoConferido[]>
  /** Substitui o resultado anterior da vaga. */
  salvar(idVaga: string, itens: RequisitoConferido[]): Promise<void>
}

export function repositorioEvidenciasSupabase(supabase: SupabaseClient): RepositorioEvidencias {
  return {
    async carregar(idVaga) {
      const { data, error } = await supabase
        .from('requisitos_evidencias')
        .select('requisito, obrigatorio, trechos_cv, status, ordem')
        .eq('vaga_id', idVaga)
        .order('ordem')
      if (error) throw error
      return (data ?? []).map((l) => ({
        requisito: l.requisito,
        obrigatorio: l.obrigatorio,
        status: l.status,
        trechos: l.trechos_cv,
      }))
    },
    async salvar(idVaga, itens) {
      const apagar = await supabase.from('requisitos_evidencias').delete().eq('vaga_id', idVaga)
      if (apagar.error) throw apagar.error
      if (itens.length === 0) return
      const { error } = await supabase.from('requisitos_evidencias').insert(
        itens.map((i, ordem) => ({
          vaga_id: idVaga,
          ordem,
          requisito: i.requisito,
          obrigatorio: i.obrigatorio,
          trechos_cv: i.trechos,
          status: i.status,
        })),
      )
      if (error) throw error
    },
  }
}
