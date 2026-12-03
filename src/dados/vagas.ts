import type { SupabaseClient } from '@supabase/supabase-js'
import type { ModeloTrabalho, VagaExtraida } from '../dominio/tipos'

export type NovaVagaDados = VagaExtraida & { texto: string; link: string }
export type VagaSalva = NovaVagaDados & { id: string; criadoEm: string }
export type VagaResumo = { id: string; cargo: string; empresa: string; criadoEm: string }

/** Onde as vagas ficam guardadas (nos testes, uma versão falsa). */
export interface RepositorioVagas {
  /** Salva e devolve o id da vaga. */
  criar(vaga: NovaVagaDados): Promise<string>
  /** Vagas mais recentes primeiro. */
  listar(): Promise<VagaResumo[]>
  obter(id: string): Promise<VagaSalva | null>
  /** Apaga a vaga e tudo ligado a ela (análise, CVs adaptados, candidatura). */
  excluir(id: string): Promise<void>
}

type LinhaVaga = {
  id: string
  cargo: string | null
  empresa: string | null
  link: string | null
  texto: string
  modelo: ModeloTrabalho | null
  requisitos: { obrigatorios?: string[]; desejaveis?: string[] } | null
  palavras_chave: string[]
  valores: string[]
  criado_em: string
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
    async listar() {
      const { data, error } = await supabase
        .from('vagas')
        .select('id, cargo, empresa, criado_em')
        .order('criado_em', { ascending: false })
        .limit(1000)
      if (error) throw error
      return (data ?? []).map((l) => ({
        id: l.id,
        cargo: l.cargo ?? '',
        empresa: l.empresa ?? '',
        criadoEm: l.criado_em,
      }))
    },
    async excluir(id) {
      const { error } = await supabase.from('vagas').delete().eq('id', id)
      if (error) throw error
    },
    async obter(id) {
      const { data, error } = await supabase.from('vagas').select('*').eq('id', id).maybeSingle<LinhaVaga>()
      if (error) throw error
      if (!data) return null
      return {
        id: data.id,
        criadoEm: data.criado_em,
        cargo: data.cargo ?? '',
        empresa: data.empresa ?? '',
        link: data.link ?? '',
        texto: data.texto,
        modelo: data.modelo,
        obrigatorios: data.requisitos?.obrigatorios ?? [],
        desejaveis: data.requisitos?.desejaveis ?? [],
        palavrasChave: data.palavras_chave,
        valores: data.valores,
      }
    },
  }
}
