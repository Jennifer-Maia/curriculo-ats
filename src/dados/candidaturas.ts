import type { SupabaseClient } from '@supabase/supabase-js'
import type { Candidatura, StatusCandidatura } from '../dominio/candidaturas'

export interface RepositorioCandidaturas {
  /** Registra com status "Candidatei" e a data de hoje. */
  registrar(idVaga: string, idVersao: string | null): Promise<Candidatura>
  /** Mais recentes primeiro. */
  listar(): Promise<Candidatura[]>
  /** A candidatura da vaga, se já existir. */
  daVaga(idVaga: string): Promise<Candidatura | null>
  mudarStatus(id: string, status: StatusCandidatura): Promise<void>
}

type Linha = { id: string; vaga_id: string; versao_id: string | null; data: string; status: StatusCandidatura }

const COLUNAS = 'id, vaga_id, versao_id, data, status'

/** Junta cargo/empresa da vaga e a nota da versão (consultas separadas: simples e sem depender de embed). */
async function completar(supabase: SupabaseClient, linhas: Linha[]): Promise<Candidatura[]> {
  if (linhas.length === 0) return []
  const idsVagas = [...new Set(linhas.map((l) => l.vaga_id))]
  const idsVersoes = [...new Set(linhas.map((l) => l.versao_id).filter((x): x is string => x !== null))]
  const [vagas, versoes] = await Promise.all([
    supabase.from('vagas').select('id, cargo, empresa').in('id', idsVagas),
    idsVersoes.length
      ? supabase.from('cv_versoes').select('id, nota_ats').in('id', idsVersoes)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (vagas.error) throw vagas.error
  if (versoes.error) throw versoes.error
  const vaga = new Map((vagas.data ?? []).map((v) => [v.id as string, v]))
  const nota = new Map((versoes.data ?? []).map((v) => [v.id as string, v.nota_ats as number | null]))
  return linhas.map((l) => ({
    id: l.id,
    idVaga: l.vaga_id,
    idVersao: l.versao_id,
    cargo: (vaga.get(l.vaga_id)?.cargo as string | null) ?? '',
    empresa: (vaga.get(l.vaga_id)?.empresa as string | null) ?? '',
    data: l.data,
    status: l.status,
    nota: l.versao_id ? (nota.get(l.versao_id) ?? null) : null,
  }))
}

/** Tabela candidaturas (o RLS garante que cada um só vê as suas). */
export function repositorioCandidaturasSupabase(supabase: SupabaseClient): RepositorioCandidaturas {
  return {
    async registrar(idVaga, idVersao) {
      const { data, error } = await supabase
        .from('candidaturas')
        .insert({ vaga_id: idVaga, versao_id: idVersao, status: 'candidatei' })
        .select(COLUNAS)
        .single<Linha>()
      if (error) throw error
      const [c] = await completar(supabase, [data])
      return c
    },
    async listar() {
      const { data, error } = await supabase
        .from('candidaturas')
        .select(COLUNAS)
        .order('data', { ascending: false })
        .order('atualizado_em', { ascending: false })
        .limit(200)
      if (error) throw error
      return completar(supabase, (data ?? []) as Linha[])
    },
    async daVaga(idVaga) {
      const { data, error } = await supabase
        .from('candidaturas')
        .select(COLUNAS)
        .eq('vaga_id', idVaga)
        .order('data', { ascending: false })
        .limit(1)
        .maybeSingle<Linha>()
      if (error) throw error
      if (!data) return null
      const [c] = await completar(supabase, [data])
      return c
    },
    async mudarStatus(id, status) {
      const { error } = await supabase.from('candidaturas').update({ status }).eq('id', id)
      if (error) throw error
    },
  }
}
