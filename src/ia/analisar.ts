import { conferirLigacoes, requisitosDaVaga, type RequisitoConferido } from '../dominio/requisitos'
import type { AvaliacaoIA, Cv, LigacaoIA, Vaga } from '../dominio/tipos'
import type { ClienteIA } from './cliente'

/** Análise completa de um CV para uma vaga: requisitos × experiência + avaliação da IA (2 chamadas). */
export async function analisarCvParaVaga(
  ia: ClienteIA,
  vaga: Vaga,
  cv: Cv,
): Promise<{ evidencias: RequisitoConferido[]; avaliacao: AvaliacaoIA }> {
  const requisitos = requisitosDaVaga(vaga)
  const [ligacao, avaliacao] = await Promise.all([
    requisitos.length > 0
      ? ia.chamar<{ ligacoes: LigacaoIA[] }>('ligar-requisitos', { cv, requisitos })
      : Promise.resolve({ ligacoes: [] }),
    ia.chamar<AvaliacaoIA>('avaliar', {
      cv,
      vaga: {
        cargo: vaga.cargo,
        obrigatorios: vaga.obrigatorios,
        desejaveis: vaga.desejaveis,
        palavrasChave: vaga.palavrasChave,
      },
    }),
  ])
  return { evidencias: conferirLigacoes(requisitos, ligacao.ligacoes, cv), avaliacao }
}
