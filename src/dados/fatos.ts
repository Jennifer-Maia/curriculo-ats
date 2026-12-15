import type { SupabaseClient } from '@supabase/supabase-js'
import type { Fato } from '../dominio/fatos'

/** Fatos da pessoa (spec 0015, tabela `fatos`): valem para todas as vagas. */
export interface RepositorioFatos {
  /** Todos os fatos da pessoa, mais antigos primeiro. */
  listar(): Promise<Fato[]>
  /** Grava um fato novo (com a vaga em que foi respondido). */
  salvar(fato: Fato, idVaga: string | null): Promise<Fato>
  excluir(id: string): Promise<void>
}

type Linha = {
  id: string
  assunto: string
  requisito: string
  pergunta: string
  resposta: string
  nivel: Fato['nivel']
  experiencia: number | null
}

const COLUNAS = 'id, assunto, requisito, pergunta, resposta, nivel, experiencia'
const paraFato = (l: Linha): Fato => ({ ...l })

export function repositorioFatosSupabase(supabase: SupabaseClient): RepositorioFatos {
  return {
    async listar() {
      const { data, error } = await supabase.from('fatos').select(COLUNAS).order('criado_em')
      if (error) throw error
      return ((data ?? []) as Linha[]).map(paraFato)
    },
    async salvar(f, idVaga) {
      const { data, error } = await supabase
        .from('fatos')
        .insert({
          vaga_id: idVaga,
          assunto: f.assunto,
          requisito: f.requisito,
          pergunta: f.pergunta,
          resposta: f.resposta,
          nivel: f.nivel,
          experiencia: f.experiencia,
        })
        .select(COLUNAS)
        .single()
      if (error) throw error
      return paraFato(data as Linha)
    },
    async excluir(id) {
      const { error } = await supabase.from('fatos').delete().eq('id', id)
      if (error) throw error
    },
  }
}
