import type { Acoes } from './acoes.ts'
import { avaliar } from './acoes/avaliar.ts'
import { extrairCv } from './acoes/extrair-cv.ts'
import { extrairVaga } from './acoes/extrair-vaga.ts'
import { ligarRequisitos } from './acoes/ligar-requisitos.ts'
import { sugerir } from './acoes/sugerir.ts'

/**
 * Ações de IA disponíveis. Cada ticket acrescenta a sua aqui
 * (extrair-cv, extrair-vaga, ligar-requisitos, avaliar, sugerir).
 */
export const ACOES: Acoes = {
  'extrair-cv': extrairCv,
  'extrair-vaga': extrairVaga,
  'ligar-requisitos': ligarRequisitos,
  avaliar,
  sugerir,
}
