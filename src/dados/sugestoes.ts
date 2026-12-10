import type { SupabaseClient } from '@supabase/supabase-js'
import { lerErro, type FuncoesSupabase } from '../ia/cliente'

export type VagaSugerida = {
  id: string
  cargo: string
  empresa: string
  local: string
  contrato: string
  senioridade: string
  link: string
  descricao: string
  publicadaEm: string | null
  /** De onde veio a vaga (spec 0009). */
  fonte: Fonte
  /** Faixa salarial, quando a vaga informa; senão vazio. */
  salario: string
}

export type Fonte = 'solides' | 'gupy' | 'joonow'

export const NOME_FONTE: Record<Fonte, string> = { solides: 'Sólides', gupy: 'Gupy', joonow: 'Joonow' }

/** Resultado do "Buscar agora": vagas novas e as fontes que não responderam. */
export type ResultadoBusca = { novas: number; falhas: Fonte[] }

export type Decisao = 'trazida' | 'descartada'

/** Vagas sugeridas da Sólides, Gupy e Joonow (specs 0008 a 0010). Nos testes, uma versão falsa. */
export interface RepositorioSugestoes {
  /** Sugestões dos últimos 60 dias que a pessoa ainda não trouxe nem descartou. */
  listar(): Promise<VagaSugerida[]>
  decidir(id: string, decisao: Decisao): Promise<void>
  /** Busca agora nas fontes; devolve quantas vagas novas entraram e quais fontes falharam. */
  buscarAgora(): Promise<ResultadoBusca>
}

const DIAS = 60

export function repositorioSugestoesSupabase(supabase: SupabaseClient, funcoes: FuncoesSupabase): RepositorioSugestoes {
  return {
    async listar() {
      const desde = new Date(Date.now() - DIAS * 86_400_000).toISOString()
      const [vagas, decisoes] = await Promise.all([
        supabase
          .from('vagas_solides')
          .select('solides_id, cargo, empresa, local, contrato, senioridade, link, descricao, publicada_em, fonte, salario')
          .gte('encontrada_em', desde)
          .order('encontrada_em', { ascending: false })
          .limit(300),
        supabase.from('vagas_solides_decisoes').select('solides_id'),
      ])
      if (vagas.error) throw vagas.error
      if (decisoes.error) throw decisoes.error
      const decididas = new Set((decisoes.data ?? []).map((d) => d.solides_id as string))
      return (vagas.data ?? [])
        .filter((l) => !decididas.has(l.solides_id))
        .map((l) => ({
          id: l.solides_id,
          cargo: l.cargo,
          empresa: l.empresa,
          local: l.local,
          contrato: l.contrato,
          senioridade: l.senioridade,
          link: l.link,
          descricao: l.descricao,
          publicadaEm: l.publicada_em,
          fonte: Object.hasOwn(NOME_FONTE, l.fonte) ? (l.fonte as Fonte) : 'solides',
          salario: l.salario ?? '',
        }))
    },
    async decidir(id, decisao) {
      const { error } = await supabase
        .from('vagas_solides_decisoes')
        .upsert({ solides_id: id, decisao }, { onConflict: 'user_id,solides_id' })
      if (error) throw error
    },
    async buscarAgora() {
      const { data, error } = await funcoes.invoke('buscar-sugestoes', { body: {} })
      if (error) throw await lerErro(error)
      const { novas, falhas } = (data as { resultado: { novas: number; falhas?: string[] } }).resultado
      return { novas, falhas: (falhas ?? []).filter((f): f is Fonte => Object.hasOwn(NOME_FONTE, f)) }
    },
  }
}

/** Texto que vai para a Nova vaga ao trazer uma sugestão. */
export function textoDaSugestao(v: VagaSugerida): string {
  const topo = [v.cargo, v.empresa, [v.local, v.contrato].filter(Boolean).join(' · ')].filter(Boolean).join('\n')
  return `${topo}\n\n${v.descricao}`.trim()
}
