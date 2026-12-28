/**
 * Nota ATS — parte de regras (spec 0001, ~60% da nota final). Código puro e determinístico:
 * mesma entrada → mesma nota, com a decomposição de cada parte e os achados que tiraram pontos.
 */
import { contemTermo } from './texto'
import type { Cv, StatusRequisito, Vaga } from './tipos'

/**
 * Pesos de cada regra (somam 100). Ajuste aqui — é o único lugar.
 * O que a vaga pede vale 70: CV bem formatado, mas sem nada da vaga, não pode parecer mediano (spec 0018).
 */
export const PESOS_REGRAS = {
  obrigatorios: 50,
  desejaveis: 20,
  secoes: 7,
  contato: 5,
  datas: 5,
  bulletsComNumero: 8,
  tamanho: 3,
  formato: 2,
} as const

/** Peso das regras na nota final; o resto vem da avaliação semântica da IA. */
export const PESO_REGRAS_NA_FINAL = 0.6

/** Metade dos bullets com número já vale a nota cheia nessa regra. */
const META_BULLETS_COM_NUMERO = 0.5
/** ~2 páginas no modelo clássico. */
const MAX_PALAVRAS = 1100
const MAX_PALAVRAS_TOLERAVEL = 1600

export type IdRegra = keyof typeof PESOS_REGRAS
export type Severidade = 'alta' | 'media' | 'baixa'
export type Secao = 'contato' | 'resumo' | 'experiencia' | 'formacao' | 'habilidades' | 'geral'
export type Achado = { severidade: Severidade; secao: Secao; mensagem: string }
export type ParteNota = { id: IdRegra; nome: string; peso: number; pontos: number; achados: Achado[] }
export type NotaRegras = { total: number; partes: ParteNota[] }
export type Faixa = 'otimo' | 'bom' | 'melhorar'

type Avaliacao = { fracao: number; achados: Achado[] }

/** Resultado de requisitos × experiência (já conferido), quando existir. */
export type EvidenciaNota = { requisito: string; obrigatorio: boolean; status: StatusRequisito }

const VALOR_STATUS: Record<StatusRequisito, number> = { comprovado: 1, parcial: 0.5, falta: 0 }

const NOMES: Record<IdRegra, string> = {
  obrigatorios: 'Requisitos obrigatórios',
  desejaveis: 'Desejáveis e palavras-chave',
  secoes: 'Seções padrão',
  contato: 'Contato completo',
  datas: 'Datas consistentes',
  bulletsComNumero: 'Conquistas com número',
  tamanho: 'Tamanho (1–2 páginas)',
  formato: 'Formato simples',
}

/** Todo o texto do CV numa string (para buscas e checagens). */
export function textoDoCv(cv: Cv): string {
  const { contato: c } = cv
  return [
    c.nome, c.email, c.telefone, c.local, c.linkedin ?? '', c.github ?? '', c.portfolio ?? '',
    cv.titulo ?? '',
    cv.resumo,
    ...cv.experiencias.flatMap((e) => [e.cargo, e.empresa, ...e.bullets]),
    ...cv.formacao.flatMap((f) => [f.curso, f.instituicao]),
    ...cv.habilidades,
    ...(cv.idiomas ?? []),
    ...(cv.projetos ?? []).flatMap((p) => [p.nome, p.link ?? '', ...p.bullets]),
    ...(cv.cursos ?? []).flatMap((x) => [x.nome, x.instituicao]),
  ].join('\n')
}

/** Termos sem repetir (ignorando maiúsculas), mantendo a primeira grafia. */
function unicos(termos: string[]): string[] {
  const vistos = new Map<string, string>()
  for (const t of termos.map((x) => x.trim()).filter(Boolean)) {
    if (!vistos.has(t.toLowerCase())) vistos.set(t.toLowerCase(), t)
  }
  return [...vistos.values()]
}

function cobertura(texto: string, termos: string[], achado: (t: string) => Achado): Avaliacao {
  const lista = unicos(termos)
  if (lista.length === 0) return { fracao: 1, achados: [] }
  const faltando = lista.filter((t) => !contemTermo(texto, t))
  return { fracao: (lista.length - faltando.length) / lista.length, achados: faltando.map(achado) }
}

/** Nota pela comparação requisito a requisito (frases longas não precisam aparecer iguais no CV). */
function porEvidencias(evidencias: EvidenciaNota[], tipo: 'obrigatório' | 'desejável'): Avaliacao {
  const fracao = evidencias.reduce((a, e) => a + VALOR_STATUS[e.status], 0) / evidencias.length
  const achados: Achado[] = evidencias.flatMap((e): Achado[] => {
    if (e.status === 'falta') {
      return [{ severidade: tipo === 'obrigatório' ? 'alta' : 'media', secao: 'experiencia', mensagem: `Falta requisito ${tipo}: "${e.requisito}"` }]
    }
    if (e.status === 'parcial' && tipo === 'obrigatório') {
      return [{ severidade: 'media', secao: 'experiencia', mensagem: `Requisito só parcialmente comprovado: "${e.requisito}"` }]
    }
    return []
  })
  return { fracao, achados }
}

function avaliarObrigatorios(texto: string, vaga: Vaga, evidencias?: EvidenciaNota[]): Avaliacao {
  const obrig = evidencias?.filter((e) => e.obrigatorio) ?? []
  if (obrig.length > 0) return porEvidencias(obrig, 'obrigatório')
  return cobertura(texto, vaga.obrigatorios, (t) => ({
    severidade: 'alta',
    secao: 'habilidades',
    mensagem: `Falta requisito obrigatório: "${t}"`,
  }))
}

function avaliarDesejaveis(texto: string, vaga: Vaga, evidencias?: EvidenciaNota[]): Avaliacao {
  const desej = evidencias?.filter((e) => !e.obrigatorio) ?? []
  if (evidencias && evidencias.length > 0) {
    const partes = [
      ...(desej.length > 0 ? [porEvidencias(desej, 'desejável')] : []),
      ...(vaga.palavrasChave.length > 0 ? [palavrasDesejaveis(texto, vaga.palavrasChave)] : []),
    ]
    if (partes.length === 0) return { fracao: 1, achados: [] }
    return {
      fracao: partes.reduce((a, p) => a + p.fracao, 0) / partes.length,
      achados: partes.flatMap((p) => p.achados),
    }
  }
  const obrig = new Set(vaga.obrigatorios.map((t) => t.trim().toLowerCase()))
  const termos = [...vaga.desejaveis, ...vaga.palavrasChave].filter((t) => !obrig.has(t.trim().toLowerCase()))
  return cobertura(texto, termos, (t) => ({
    severidade: 'media',
    secao: 'habilidades',
    mensagem: `Falta palavra-chave desejável: "${t}"`,
  }))
}

function palavrasDesejaveis(texto: string, palavras: string[]): Avaliacao {
  return cobertura(texto, palavras, (t) => ({
    severidade: 'media',
    secao: 'habilidades',
    mensagem: `Falta palavra-chave desejável: "${t}"`,
  }))
}

/** Palavras-chave da vaga que aparecem (ou não) no CV, sem repetir. */
export function palavrasChaveDoCv(cv: Cv, palavras: string[]): { tem: string[]; falta: string[] } {
  const texto = textoDoCv(cv)
  const unicas = unicos(palavras)
  return {
    tem: unicas.filter((t) => contemTermo(texto, t)),
    falta: unicas.filter((t) => !contemTermo(texto, t)),
  }
}

function avaliarSecoes(cv: Cv): Avaliacao {
  const secoes: [Secao, string, boolean][] = [
    ['contato', 'Contato', Boolean(cv.contato.nome.trim() && cv.contato.email.trim())],
    ['resumo', 'Resumo', Boolean(cv.resumo.trim())],
    ['experiencia', 'Experiência', cv.experiencias.length > 0],
    ['formacao', 'Formação', cv.formacao.length > 0],
    ['habilidades', 'Habilidades', cv.habilidades.length > 0],
  ]
  const faltando = secoes.filter(([, , ok]) => !ok)
  return {
    fracao: (secoes.length - faltando.length) / secoes.length,
    achados: faltando.map(([secao, nome]) => ({ severidade: 'alta', secao, mensagem: `Seção "${nome}" vazia` })),
  }
}

function avaliarContato(cv: Cv): Avaliacao {
  const campos: [keyof Cv['contato'], string][] = [
    ['nome', 'nome'],
    ['email', 'e-mail'],
    ['telefone', 'telefone'],
    ['local', 'cidade/estado'],
  ]
  const faltando = campos.filter(([campo]) => !cv.contato[campo]?.trim())
  return {
    fracao: (campos.length - faltando.length) / campos.length,
    achados: faltando.map(([, nome]) => ({ severidade: 'alta', secao: 'contato', mensagem: `Contato sem ${nome}` })),
  }
}

function avaliarDatas(cv: Cv, hoje: string): Avaliacao {
  const achados: Achado[] = []
  let desconto = 0
  for (const e of cv.experiencias) {
    const quem = `${e.cargo} (${e.empresa})`
    if (e.inicio > hoje || (e.fim !== null && e.fim > hoje)) {
      achados.push({ severidade: 'alta', secao: 'experiencia', mensagem: `${quem}: data no futuro` })
      desconto += 0.5
    }
    if (e.fim !== null && e.fim < e.inicio) {
      achados.push({ severidade: 'alta', secao: 'experiencia', mensagem: `${quem}: fim antes do início` })
      desconto += 0.5
    }
  }
  const foraDeOrdem = cv.experiencias.some((e, i) => i > 0 && e.inicio > cv.experiencias[i - 1].inicio)
  if (foraDeOrdem) {
    achados.push({
      severidade: 'baixa',
      secao: 'experiencia',
      mensagem: 'Experiências fora da ordem (mais recente primeiro)',
    })
    desconto += 0.25
  }
  return { fracao: Math.max(0, 1 - desconto), achados }
}

function avaliarBullets(cv: Cv): Avaliacao {
  const bullets = cv.experiencias.flatMap((e) => e.bullets).filter((b) => b.trim())
  if (bullets.length === 0) return { fracao: 0, achados: [{ severidade: 'alta', secao: 'experiencia', mensagem: 'Experiências sem conquistas (bullets)' }] }
  const comNumero = bullets.filter((b) => /\d/.test(b)).length
  const proporcao = comNumero / bullets.length
  const fracao = Math.min(1, proporcao / META_BULLETS_COM_NUMERO)
  const achados: Achado[] =
    fracao < 1
      ? [{
          severidade: 'media',
          secao: 'experiencia',
          mensagem: `Só ${comNumero} de ${bullets.length} conquistas têm número (ideal: metade ou mais)`,
        }]
      : []
  return { fracao, achados }
}

function avaliarTamanho(texto: string): Avaliacao {
  const palavras = texto.split(/\s+/).filter(Boolean).length
  if (palavras <= MAX_PALAVRAS) return { fracao: 1, achados: [] }
  const fracao = palavras <= MAX_PALAVRAS_TOLERAVEL ? 0.5 : 0
  return {
    fracao,
    achados: [{ severidade: 'media', secao: 'geral', mensagem: `CV longo demais (${palavras} palavras; ideal até ${MAX_PALAVRAS})` }],
  }
}

function avaliarFormato(cv: Cv): Avaliacao {
  const linhas = (cv.textoOriginal ?? '').split('\n')
  const temTabela = linhas.some((l) => (l.match(/\|/g)?.length ?? 0) >= 2 || l.includes('\t'))
  return temTabela
    ? { fracao: 0, achados: [{ severidade: 'media', secao: 'geral', mensagem: 'O CV parece ter tabela ou colunas; o ATS lê mal' }] }
    : { fracao: 1, achados: [] }
}

/**
 * @param hoje mês atual "AAAA-MM" (parâmetro para a nota ser determinística).
 * @param evidencias resultado de requisitos × experiência; quando existe, é ele que mede os requisitos.
 */
export function calcularNotaRegras(cv: Cv, vaga: Vaga, hoje: string, evidencias?: EvidenciaNota[]): NotaRegras {
  const texto = textoDoCv(cv)
  const avaliacoes: Record<IdRegra, Avaliacao> = {
    obrigatorios: avaliarObrigatorios(texto, vaga, evidencias),
    desejaveis: avaliarDesejaveis(texto, vaga, evidencias),
    secoes: avaliarSecoes(cv),
    contato: avaliarContato(cv),
    datas: avaliarDatas(cv, hoje),
    bulletsComNumero: avaliarBullets(cv),
    tamanho: avaliarTamanho(texto),
    formato: avaliarFormato(cv),
  }
  const partes = (Object.keys(PESOS_REGRAS) as IdRegra[]).map((id) => ({
    id,
    nome: NOMES[id],
    peso: PESOS_REGRAS[id],
    pontos: PESOS_REGRAS[id] * avaliacoes[id].fracao,
    achados: avaliacoes[id].achados,
  }))
  return { total: Math.round(partes.reduce((a, p) => a + p.pontos, 0)), partes }
}

export function faixaDaNota(nota: number): Faixa {
  if (nota >= 85) return 'otimo'
  if (nota >= 70) return 'bom'
  return 'melhorar'
}

/** Nota final = regras (60%) + IA (40%). Sem nota da IA, vale só a das regras. */
export function notaFinal(regras: number, ia: number | null): number {
  if (ia === null) return regras
  return Math.round(regras * PESO_REGRAS_NA_FINAL + ia * (1 - PESO_REGRAS_NA_FINAL))
}
