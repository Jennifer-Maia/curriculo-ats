import type { Acoes } from './acoes.ts'
import { avaliar } from './acoes/avaliar.ts'
import { extrairCv } from './acoes/extrair-cv.ts'
import { extrairVaga } from './acoes/extrair-vaga.ts'
import { ligarRequisitos } from './acoes/ligar-requisitos.ts'
import { melhorarCv, reescreverComResposta } from './acoes/melhorar-cv.ts'
import { perguntarVaga } from './acoes/perguntar-vaga.ts'
import { sugerir } from './acoes/sugerir.ts'

/**
 * Ações de IA disponíveis. Cada ticket acrescenta a sua aqui
 * (extrair-cv, extrair-vaga, ligar-requisitos, avaliar, sugerir; melhorar-cv e reescrever-com-resposta da spec 0002;
 * perguntar-vaga da spec 0015).
 */
export const ACOES: Acoes = {
  'extrair-cv': extrairCv,
  'extrair-vaga': extrairVaga,
  'ligar-requisitos': ligarRequisitos,
  avaliar,
  sugerir,
  'melhorar-cv': melhorarCv,
  'reescrever-com-resposta': reescreverComResposta,
  'perguntar-vaga': perguntarVaga,
}
