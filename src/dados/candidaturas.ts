import type { SupabaseClient } from '@supabase/supabase-js'
import type { Candidatura, StatusCandidatura } from '../dominio/candidaturas'

export interface RepositorioCandidaturas {
  /** Registra como "Candidatei" com a data de hoje (aproveita a linha se a vaga já estava salva). */
  registrar(idVaga: string, idVersao: string | null): Promise<Candidatura>
  /** Mais recentes primeiro. */
  listar(): Promise<Candidatura[]>
  /** A candidatura da vaga, se já existir. */
  daVaga(idVaga: string): Promise<Candidatura | null>
  mudarStatus(id: string, status: StatusCandidatura): Promise<void>
  /** Marca a vaga como "para candidatar" (salva) ou descartada (desisti). */
  marcar(idVaga: string, status: 'salva' | 'desisti'): Promise<Candidatura>
}

/** Data de hoje no fuso da pessoa, AAAA-MM-DD. */
function hoje(): string {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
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
      ? supabase.from('cv_versoes').select('id, nota_ats, nota_completa').in('id', idsVersoes)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (vagas.error) throw vagas.error
  if (versoes.error) throw versoes.error
  const vaga = new Map((vagas.data ?? []).map((v) => [v.id as string, v]))
  // A nota depois da adaptação (análise completa, spec 0014) vale mais que a estimativa.
  const nota = new Map(
    (versoes.data ?? []).map((v) => [v.id as string, (v.nota_completa ?? v.nota_ats) as number | null]),
  )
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

/** Atualiza a candidatura da vaga, ou cria se ainda não houver (uma por vaga). */
async function gravar(supabase: SupabaseClient, idVaga: string, campos: Partial<Linha>): Promise<Candidatura> {
  const atual = await supabase
    .from('candidaturas')
    .select('id')
    .eq('vaga_id', idVaga)
    .order('data', { ascending: false })
    .order('atualizado_em', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>()
  if (atual.error) throw atual.error
  const tabela = supabase.from('candidaturas')
  const { data, error } = await (
    atual.data ? tabela.update(campos).eq('id', atual.data.id) : tabela.insert({ vaga_id: idVaga, ...campos })
  )
    .select(COLUNAS)
    .single<Linha>()
  if (error) throw error
  const [c] = await completar(supabase, [data])
  return c
}

/** Tabela candidaturas (o RLS garante que cada um só vê as suas). */
export function repositorioCandidaturasSupabase(supabase: SupabaseClient): RepositorioCandidaturas {
  return {
    async registrar(idVaga, idVersao) {
      return gravar(supabase, idVaga, { versao_id: idVersao, status: 'candidatei', data: hoje() })
    },
    async marcar(idVaga, status) {
      return gravar(supabase, idVaga, { status })
    },
    async listar() {
      const { data, error } = await supabase
        .from('candidaturas')
        .select(COLUNAS)
        .order('data', { ascending: false })
        .order('atualizado_em', { ascending: false })
        .limit(1000)
      if (error) throw error
      return completar(supabase, (data ?? []) as Linha[])
    },
    async daVaga(idVaga) {
      const { data, error } = await supabase
        .from('candidaturas')
        .select(COLUNAS)
        .eq('vaga_id', idVaga)
        .order('data', { ascending: false })
        .order('atualizado_em', { ascending: false })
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
