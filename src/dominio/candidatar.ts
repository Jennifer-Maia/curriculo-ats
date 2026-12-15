/**
 * "Vale a pena se candidatar?" (spec 0014). Referência de mercado: ferramentas de ATS (ex.: Jobscan)
 * recomendam 75% ou mais de compatibilidade.
 */

export const NOTA_PARA_CANDIDATAR = 75
const NOTA_FORTE = 85
const NOTA_TALVEZ = 60

export type NivelVeredito = 'forte' | 'vale' | 'talvez' | 'baixa'
export type Veredito = { nivel: NivelVeredito; titulo: string; texto: string }

const VEREDITOS: Record<NivelVeredito, Omit<Veredito, 'nivel'>> = {
  forte: {
    titulo: 'Candidate-se já',
    texto: 'Nota alta: boas chances de passar no filtro ATS e chegar a uma pessoa recrutadora.',
  },
  vale: {
    titulo: 'Vale a pena se candidatar',
    texto: `A partir de ${NOTA_PARA_CANDIDATAR}, o CV costuma passar no filtro ATS.`,
  },
  talvez: {
    titulo: 'Dá para tentar',
    texto: `Abaixo de ${NOTA_PARA_CANDIDATAR} o filtro pode barrar. Responda as perguntas da vaga e adapte o CV para passar de ${NOTA_PARA_CANDIDATAR}.`,
  },
  baixa: {
    titulo: 'Chance baixa',
    texto: `Abaixo de ${NOTA_TALVEZ} o ATS costuma barrar. Se a vaga não for prioridade, foque em outras.`,
  },
}

/**
 * @param obrigatoriosEmFalta requisitos obrigatórios com status "falta".
 * Faltando mais da metade dos obrigatórios, o veredito não passa de "talvez".
 */
export function vereditoCandidatura(nota: number, obrigatoriosEmFalta: number, totalObrigatorios: number): Veredito {
  let nivel: NivelVeredito =
    nota >= NOTA_FORTE ? 'forte' : nota >= NOTA_PARA_CANDIDATAR ? 'vale' : nota >= NOTA_TALVEZ ? 'talvez' : 'baixa'
  const muitosFaltando = totalObrigatorios > 0 && obrigatoriosEmFalta / totalObrigatorios > 0.5
  if (muitosFaltando && (nivel === 'forte' || nivel === 'vale')) nivel = 'talvez'
  const aviso = muitosFaltando
    ? ` Faltam ${obrigatoriosEmFalta} de ${totalObrigatorios} requisitos obrigatórios: mesmo passando no robô, a pessoa recrutadora pode barrar.`
    : ''
  return { nivel, titulo: VEREDITOS[nivel].titulo, texto: VEREDITOS[nivel].texto + aviso }
}
