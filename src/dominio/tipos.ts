/** Modelo do domínio (spec 0001). Datas no formato "AAAA-MM". */

export type Contato = {
  nome: string
  email: string
  telefone: string
  local: string
  linkedin?: string
  github?: string
  portfolio?: string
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

export type Projeto = { nome: string; link?: string; bullets: string[] }

/** Curso livre ou certificação (formação acadêmica fica em `Formacao`). */
export type Curso = { nome: string; instituicao: string; conclusao?: string }

export type Cv = {
  contato: Contato
  /** Título profissional, logo abaixo do nome (spec 0018). */
  titulo?: string
  resumo: string
  experiencias: Experiencia[]
  formacao: Formacao[]
  habilidades: string[]
  idiomas?: string[]
  /** Opcionais: CVs salvos antes da spec 0018 não têm. */
  projetos?: Projeto[]
  cursos?: Curso[]
  /** Só no CV adaptado (spec 0019): nomes dos projetos que a pessoa tirou desta vaga. */
  projetosOcultos?: string[]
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

export type ModeloTrabalho = 'remoto' | 'hibrido' | 'presencial'

/** O que a IA extrai do texto de uma vaga (ação extrair-vaga). Editável antes de salvar. */
export type VagaExtraida = {
  cargo: string
  empresa: string
  modelo: ModeloTrabalho | null
  obrigatorios: string[]
  desejaveis: string[]
  palavrasChave: string[]
  valores: string[]
}

export type StatusRequisito = 'comprovado' | 'parcial' | 'falta'
export type TrechoCv = { secao: string; trecho: string }
/** O que a IA devolve em ligar-requisitos (antes da conferência). */
export type LigacaoIA = { indice: number; status: StatusRequisito; trechos: TrechoCv[] }

export type SecaoCv = 'contato' | 'resumo' | 'experiencia' | 'formacao' | 'habilidades' | 'geral'
/** Achado da avaliação da IA (ação avaliar). `trecho` = parte do CV citada ("" se geral). */
export type AchadoIA = { severidade: 'alta' | 'media' | 'baixa'; secao: SecaoCv; mensagem: string; trecho: string }
/** Parte da nota que vem da IA (40%). */
export type AvaliacaoIA = { nota: number; resumo: string; achados: AchadoIA[] }

/** Item do CV que uma sugestão muda. */
export type AlvoSugestao =
  | { tipo: 'resumo' }
  | { tipo: 'bullet'; experiencia: number; bullet: number }
  | { tipo: 'habilidades' }

/** Sugestão como a IA devolve (ação sugerir). Em habilidades, `depois` tem um item por linha. */
export type SugestaoIA = { alvo: AlvoSugestao; depois: string; motivo: string; ganho: number }

/** Formato plano que a IA devolve em sugerir (índices = -1 quando não se aplicam). */
export type SugestaoPlanaIA = {
  tipo: 'resumo' | 'bullet' | 'habilidades'
  experiencia: number
  bullet: number
  depois: string
  motivo: string
  ganho: number
}

/** Item que a IA devolve em melhorar-cv (spec 0002). `pergunta` = "" quando não precisa de dado novo. */
export type MelhoriaPlanaIA = {
  tipo: 'resumo' | 'bullet' | 'habilidades'
  experiencia: number
  bullet: number
  problema: string
  depois: string
  pergunta: string
}
