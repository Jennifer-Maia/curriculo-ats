import type { SupabaseClient } from '@supabase/supabase-js'
import type { AvaliacaoIA } from '../dominio/tipos'

/** Parte da nota que vem da IA, uma por vaga (tabela avaliacoes_ia). */
export interface RepositorioAvaliacoes {
  carregar(idVaga: string): Promise<AvaliacaoIA | null>
  salvar(idVaga: string, avaliacao: AvaliacaoIA): Promise<void>
}

export function repositorioAvaliacoesSupabase(supabase: SupabaseClient): RepositorioAvaliacoes {
  return {
    async carregar(idVaga) {
      const { data, error } = await supabase
        .from('avaliacoes_ia')
        .select('nota, resumo, achados')
        .eq('vaga_id', idVaga)
        .maybeSingle()
      if (error) throw error
      return data ? { nota: data.nota, resumo: data.resumo, achados: data.achados } : null
    },
    async salvar(idVaga, a) {
      const { error } = await supabase
        .from('avaliacoes_ia')
        .upsert(
          { vaga_id: idVaga, nota: a.nota, resumo: a.resumo, achados: a.achados, criado_em: new Date().toISOString() },
          { onConflict: 'user_id,vaga_id' },
        )
      if (error) throw error
    },
  }
}
