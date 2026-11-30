import type { SupabaseClient } from '@supabase/supabase-js'
import type { Cv } from '../dominio/tipos'

export type CvSalvo = { cv: Cv; textoOriginal: string; atualizadoEm: string }

/** Onde o CV base fica guardado (nos testes, uma versão falsa). */
export interface RepositorioCv {
  carregar(): Promise<CvSalvo | null>
  salvar(cv: Cv, textoOriginal: string): Promise<void>
}

/** Tabela cv_base (uma linha por pessoa; o RLS garante que cada um só vê o seu). */
export function repositorioCvSupabase(supabase: SupabaseClient): RepositorioCv {
  return {
    async carregar() {
      const { data, error } = await supabase
        .from('cv_base')
        .select('secoes, texto_original, atualizado_em')
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      return { cv: data.secoes as Cv, textoOriginal: data.texto_original, atualizadoEm: data.atualizado_em }
    },
    async salvar(cv, textoOriginal) {
      const { error } = await supabase
        .from('cv_base')
        .upsert({ secoes: cv, texto_original: textoOriginal }, { onConflict: 'user_id' })
      if (error) throw error
    },
  }
}
