/** Modelo do domínio (spec 0001). Datas no formato "AAAA-MM". */

export type Contato = {
  nome: string
  email: string
  telefone: string
  local: string
  linkedin?: string
}

export type Experiencia = {
  cargo: string
  empresa: string
  inicio: string
  /** null = emprego atual. */
  fim: string | null
  bullets: string[]
}

export type Formacao = { curso: string; instituicao: string; conclusao?: string }

export type Cv = {
  contato: Contato
  resumo: string
  experiencias: Experiencia[]
  formacao: Formacao[]
  habilidades: string[]
  idiomas?: string[]
  /** Texto como foi importado (PDF/DOCX/colado), quando houver. Usado para checar formato. */
  textoOriginal?: string
}

export type Vaga = {
  cargo: string
  empresa: string
  obrigatorios: string[]
  desejaveis: string[]
  palavrasChave: string[]
}
