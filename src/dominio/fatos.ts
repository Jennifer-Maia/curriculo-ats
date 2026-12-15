/**
 * Fatos da pessoa (spec 0015): respostas às "Perguntas desta vaga". Valem para todas as vagas.
 * "sim" e "pouco" viram fonte de verdade para a IA e para a checagem "nunca inventar"; "nao" é proibido.
 */
import type { RequisitoConferido } from './requisitos'
import type { Cv, StatusRequisito } from './tipos'

export type NivelFato = 'sim' | 'pouco' | 'nao'
export type Fato = {
  id?: string
  /** Do que se trata (ex.: "Airflow", "resultado dos painéis"). */
  assunto: string
  /** Requisito da vaga que a pergunta atendia ("" se nenhum). */
  requisito: string
  pergunta: string
  resposta: string
  nivel: NivelFato
  /** Índice da experiência do CV a que a resposta se refere, se houver. */
  experiencia: number | null
}

export type TipoPergunta = 'experiencia' | 'resultado' | 'contexto'
export type PerguntaVaga = {
  assunto: string
  requisito: string
  tipo: TipoPergunta
  pergunta: string
  exemplo: string
  /** Experiência do CV a que a pergunta se refere (-1 = nenhuma). */
  experiencia: number
}

export const MAXIMO_RESPOSTA_FATO = 600

const chave = (t: string) => t.trim().toLowerCase()
const valido = (f: Fato) => f.nivel !== 'nao'

/** Texto que conta como fonte de fatos na checagem "nunca inventar". */
export function textoDosFatos(fatos: Fato[]): string {
  return fatos
    .filter(valido)
    .map((f) => [f.assunto, f.requisito, f.resposta].filter(Boolean).join(': '))
    .join('\n')
}

/** Faltas da vaga sem os requisitos que a pessoa confirmou ter (sim/pouco). */
export function faltasSemFatos(faltas: string[], fatos: Fato[]): string[] {
  const confirmados = new Set(fatos.filter(valido).flatMap((f) => [chave(f.requisito), chave(f.assunto)]))
  return faltas.filter((r) => !confirmados.has(chave(r)))
}

/** Tira as perguntas cujo assunto ou requisito já tem resposta (qualquer nível). */
export function perguntasNovas(perguntas: PerguntaVaga[], fatos: Fato[]): PerguntaVaga[] {
  const respondidos = new Set(fatos.flatMap((f) => [chave(f.assunto), chave(f.requisito)]).filter(Boolean))
  return perguntas.filter((p) => !respondidos.has(chave(p.assunto)) && !(p.requisito && respondidos.has(chave(p.requisito))))
}

export function fatosParaIA(fatos: Fato[]) {
  return fatos.map((f) => ({ assunto: f.assunto, nivel: f.nivel, resposta: f.resposta, experiencia: f.experiencia ?? -1 }))
}

export type Lacunas = {
  requisitos: { requisito: string; obrigatorio: boolean; status: StatusRequisito }[]
  semNumero: { experiencia: number; bullet: number; texto: string }[]
}

/** O que vale perguntar: requisitos em falta/parciais e conquistas sem número. */
export function lacunasDaVaga(cv: Cv, evidencias: RequisitoConferido[]): Lacunas {
  return {
    requisitos: evidencias
      .filter((e) => e.status !== 'comprovado')
      .map((e) => ({ requisito: e.requisito, obrigatorio: e.obrigatorio, status: e.status })),
    semNumero: cv.experiencias.flatMap((e, i) =>
      e.bullets.flatMap((texto, j) => (texto.trim() && !/\d/.test(texto) ? [{ experiencia: i, bullet: j, texto }] : [])),
    ),
  }
}
