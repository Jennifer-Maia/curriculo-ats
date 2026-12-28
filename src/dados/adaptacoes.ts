import type { SupabaseClient } from '@supabase/supabase-js'
import type { SecaoSugestao, Sugestao } from '../dominio/adaptar'
import type { Cv } from '../dominio/tipos'

/** Versão do CV adaptada para uma vaga, com as sugestões e o que a pessoa decidiu em cada uma. */
export type Adaptacao = {
  idVersao: string
  sugestoes: Sugestao[]
  /** Nota da análise completa do CV adaptado (spec 0014); null se ainda não calculada ou se mudou algo depois. */
  notaDepois?: number | null
  /** Projetos que a pessoa tirou desta vaga (spec 0019). */
  projetosOcultos?: string[]
}

export interface RepositorioAdaptacoes {
  /** A adaptação mais recente da vaga, se houver. */
  carregar(idVaga: string): Promise<Adaptacao | null>
  /** Cria uma versão nova com as sugestões geradas. */
  criar(idVaga: string, sugestoes: Sugestao[], cvAdaptado: Cv, nota: number): Promise<Adaptacao>
  /** Grava a sugestão (texto, decisão, o que falta) e o CV adaptado resultante. */
  atualizar(idVersao: string, sugestao: Sugestao, cvAdaptado: Cv, nota: number): Promise<void>
  /** Grava o CV adaptado depois de escolher os projetos da vaga. */
  salvarConteudo(idVersao: string, cvAdaptado: Cv, nota: number): Promise<void>
  /** Grava a nota da análise completa do CV adaptado. */
  salvarNotaDepois(idVersao: string, nota: number): Promise<void>
}

type LinhaSugestao = {
  id: string
  secao: SecaoSugestao
  alvo: Sugestao['alvo']
  antes: string
  depois: string
  motivo: string | null
  ganho: number
  estado: Sugestao['estado']
  faltando: string[]
  editado: string | null
}

const paraSugestao = (l: LinhaSugestao): Sugestao => ({
  id: l.id,
  secao: l.secao,
  alvo: l.alvo,
  antes: l.antes,
  depois: l.depois,
  motivo: l.motivo ?? '',
  ganho: l.ganho,
  estado: l.estado,
  faltando: l.faltando,
  ...(l.editado !== null ? { editado: l.editado } : {}),
})

export function repositorioAdaptacoesSupabase(supabase: SupabaseClient): RepositorioAdaptacoes {
  return {
    async carregar(idVaga) {
      const versao = await supabase
        .from('cv_versoes')
        .select('id, nota_completa, conteudo')
        .eq('vaga_id', idVaga)
        .order('criado_em', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (versao.error) throw versao.error
      if (!versao.data) return null
      const { data, error } = await supabase
        .from('sugestoes')
        .select('id, secao, alvo, antes, depois, motivo, ganho, estado, faltando, editado')
        .eq('versao_id', versao.data.id)
        .order('ordem')
      if (error) throw error
      return {
        idVersao: versao.data.id,
        sugestoes: (data as LinhaSugestao[]).map(paraSugestao),
        notaDepois: (versao.data.nota_completa as number | null) ?? null,
        projetosOcultos: (versao.data.conteudo as Partial<Cv> | null)?.projetosOcultos ?? [],
      }
    },
    async criar(idVaga, sugestoes, cvAdaptado, nota) {
      const versao = await supabase
        .from('cv_versoes')
        .insert({ vaga_id: idVaga, conteudo: cvAdaptado, nota_ats: nota })
        .select('id')
        .single()
      if (versao.error) throw versao.error
      const { data, error } = await supabase
        .from('sugestoes')
        .insert(
          sugestoes.map((s, ordem) => ({
            versao_id: versao.data.id,
            ordem,
            secao: s.secao,
            alvo: s.alvo,
            item: s.alvo.tipo,
            antes: s.antes,
            depois: s.depois,
            motivo: s.motivo,
            ganho: s.ganho,
            estado: s.estado,
            faltando: s.faltando,
          })),
        )
        .select('id, secao, alvo, antes, depois, motivo, ganho, estado, faltando, editado, ordem')
      if (error) throw error
      const linhas = ((data ?? []) as (LinhaSugestao & { ordem: number })[]).sort((a, b) => a.ordem - b.ordem)
      return { idVersao: versao.data.id, sugestoes: linhas.map(paraSugestao), notaDepois: null }
    },
    async atualizar(idVersao, s, cvAdaptado, nota) {
      if (!s.id) throw new Error('Sugestão sem id')
      const [sug, versao] = await Promise.all([
        supabase.from('sugestoes').update({ estado: s.estado, editado: s.editado ?? null, depois: s.depois, faltando: s.faltando }).eq('id', s.id),
        // O texto mudou: a nota depois (de outro texto) deixa de valer.
        supabase.from('cv_versoes').update({ conteudo: cvAdaptado, nota_ats: nota, nota_completa: null }).eq('id', idVersao),
      ])
      if (sug.error) throw sug.error
      if (versao.error) throw versao.error
    },
    async salvarConteudo(idVersao, cvAdaptado, nota) {
      const { error } = await supabase
        .from('cv_versoes')
        .update({ conteudo: cvAdaptado, nota_ats: nota, nota_completa: null })
        .eq('id', idVersao)
      if (error) throw error
    },
    async salvarNotaDepois(idVersao, nota) {
      const { error } = await supabase.from('cv_versoes').update({ nota_completa: nota }).eq('id', idVersao)
      if (error) throw error
    },
  }
}
