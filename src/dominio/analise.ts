import { calcularNotaRegras, faixaDaNota, notaFinal, palavrasChaveDoCv, type EvidenciaNota, type Faixa, type NotaRegras } from './nota-regras'
import { trechoExisteNoCv } from './requisitos'
import type { AvaliacaoIA, Cv, SecaoCv, Vaga } from './tipos'

export type AchadoTela = { severidade: 'alta' | 'media' | 'baixa'; mensagem: string; trecho: string; origem: 'regras' | 'ia' }
export type GrupoAchados = { secao: SecaoCv; achados: AchadoTela[] }

export type Analise = {
  notaFinal: number
  faixa: Faixa
  regras: NotaRegras
  notaIA: number | null
  resumoIA: string
  palavras: { tem: string[]; falta: string[] }
  achadosPorSecao: GrupoAchados[]
}

const ORDEM_SECOES: SecaoCv[] = ['contato', 'resumo', 'experiencia', 'formacao', 'habilidades', 'geral']
const PESO_SEVERIDADE = { alta: 0, media: 1, baixa: 2 }

/**
 * Junta a nota por regras (código), a avaliação da IA e as palavras-chave numa análise para a tela.
 * Trecho que a IA cita e não existe no CV é removido (o achado continua, sem citação).
 */
export function montarAnalise(e: {
  cv: Cv
  vaga: Vaga
  evidencias: EvidenciaNota[]
  ia: AvaliacaoIA | null
  hoje: string
}): Analise {
  const regras = calcularNotaRegras(e.cv, e.vaga, e.hoje, e.evidencias.length > 0 ? e.evidencias : undefined)
  const final = notaFinal(regras.total, e.ia?.nota ?? null)

  const todos: (AchadoTela & { secao: SecaoCv })[] = [
    ...regras.partes.flatMap((p) => p.achados.map((a) => ({ ...a, trecho: '', origem: 'regras' as const }))),
    ...(e.ia?.achados ?? []).map((a) => ({
      ...a,
      trecho: a.trecho && trechoExisteNoCv(e.cv, a.trecho) ? a.trecho : '',
      origem: 'ia' as const,
    })),
  ]

  const achadosPorSecao = ORDEM_SECOES.map((secao) => ({
    secao,
    achados: todos
      .filter((a) => a.secao === secao)
      .sort((a, b) => PESO_SEVERIDADE[a.severidade] - PESO_SEVERIDADE[b.severidade])
      .map(({ severidade, mensagem, trecho, origem }) => ({ severidade, mensagem, trecho, origem })),
  })).filter((g) => g.achados.length > 0)

  return {
    notaFinal: final,
    faixa: faixaDaNota(final),
    regras,
    notaIA: e.ia?.nota ?? null,
    resumoIA: e.ia?.resumo ?? '',
    palavras: palavrasChaveDoCv(e.cv, e.vaga.palavrasChave),
    achadosPorSecao,
  }
}
