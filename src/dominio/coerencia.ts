/**
 * Coerência da adaptação (spec 0020). Código determinístico, sem IA:
 * o que a IA esquece (ferramenta comprovada), troca de lugar (ferramenta de outro emprego) ou enfraquece (resumo).
 */
import { termosDe } from './nunca-inventar'
import { contemTermo, normalizar } from './texto'
import type { AlvoSugestao, Cv, Vaga } from './tipos'

type Pedidos = Pick<Vaga, 'obrigatorios' | 'desejaveis' | 'palavrasChave'>

/** Nomes com maiúscula no CV que são área ou assunto, não ferramenta. */
const NAO_FERRAMENTA = new Set([
  'engenharia', 'tecnologia', 'dados', 'bi', 'ti', 'marketing', 'financeiro', 'controladoria', 'computacao', 'matematica',
  'estatistica', 'administracao', 'economia', 'analytics', 'negocios', 'produto', 'vendas', 'logistica', 'rh',
])

const unicos = (termos: string[]) => [...new Map(termos.map((t) => [normalizar(t), t])).values()]

/** Ferramentas que a vaga cita, as experiências ou projetos comprovam e a lista de habilidades não tem. */
export function ferramentasEsquecidas(cv: Cv, habilidades: string[], vaga: Pedidos, negados: string[] = []): string[] {
  // "Oracle: PL/SQL e ODI" → Oracle, PL, SQL, ODI. Só vale o pedaço inteiro.
  const pedidas = new Set(
    [...vaga.obrigatorios, ...vaga.desejaveis, ...vaga.palavrasChave]
      .flatMap((t) => normalizar(t).split(/[:;,/()]|\s(?:e|ou)\s/))
      .map((t) => t.trim().replace(/\.$/, '')),
  )
  const usadas = [...cv.experiencias, ...(cv.projetos ?? [])].flatMap((x) => x.bullets).flatMap(termosDe)
  return unicos(usadas).filter(
    (t) =>
      pedidas.has(normalizar(t)) &&
      !NAO_FERRAMENTA.has(normalizar(t)) &&
      !habilidades.some((h) => contemTermo(h, t)) &&
      !negados.some((n) => contemTermo(n, t)),
  )
}

/**
 * Nomes do texto novo que o CV só cita em OUTRA experiência ou projeto.
 * O que está só na lista de habilidades não entra: ali não dá para saber onde foi usado.
 * @param confirmados texto do que a pessoa já disse que é verdade.
 */
export function termosDeOutraExperiencia(cv: Cv, experiencia: number, depois: string, confirmados = ''): string[] {
  const texto = (e: Cv['experiencias'][number]) => [e.cargo, e.empresa, ...e.bullets].join('\n')
  const atual = cv.experiencias[experiencia]
  if (!atual) return []
  const daqui = `${texto(atual)}\n${confirmados}`
  const deFora = [
    ...cv.experiencias.filter((e) => e !== atual).map(texto),
    ...(cv.projetos ?? []).map((p) => [p.nome, ...p.bullets].join('\n')),
  ].join('\n')
  return unicos(termosDe(depois)).filter((t) => !contemTermo(daqui, t) && contemTermo(deFora, t))
}

const DIMINUI =
  /\b(em transicao|transicao de carreira|migrando para|aspirante|iniciante|em inicio de carreira|em busca de|buscando|busco|procuro)\b/
const MINIMO_PALAVRAS_RESUMO = 35

/** O que deixa o resumo fraco (vazio = está bom). */
export function fraquezasDoResumo(cv: Cv, resumo: string): string[] {
  const diminui = DIMINUI.exec(normalizar(resumo))
  const temResultado = cv.experiencias.some((e) => e.bullets.some((b) => /\d/.test(b)))
  return [
    ...(diminui ? ['O resumo diminui você: fala de transição ou de busca, em vez do que você já faz.'] : []),
    ...(resumo.split(/\s+/).filter(Boolean).length < MINIMO_PALAVRAS_RESUMO ? ['O resumo está curto e pode soar genérico.'] : []),
    ...(temResultado && !/\d/.test(resumo) ? ['O resumo não traz nenhum resultado com número, e seu CV tem.'] : []),
  ]
}

const EXPLICACAO = /(?<!\p{L})(?:através d|por meio d|graças a|mediante |garantindo |resultando em |com (?:a |o )?(?:otimização|padronização|automação) )[^,;.]*/iu

/** Trecho que diz como foi feito, ou no que deu, sem o original dizer. É só para a pessoa conferir. */
export function explicacaoNova(antes: string, depois: string): string | null {
  const trecho = EXPLICACAO.exec(depois)?.[0].trim()
  if (!trecho) return null
  const conteudo = (normalizar(trecho).match(/[a-z\d]{5,}/g) ?? []).filter((p) => !/^(atraves|gracas|mediante|garantindo|resultando)$/.test(p))
  const novas = conteudo.filter((p) => !contemTermo(antes, p))
  return novas.length > conteudo.length / 2 ? trecho : null
}

/** Avisos do cartão: não bloqueiam, mas pedem um olhar. */
export function avisosDaSugestao(cv: Cv, alvo: AlvoSugestao, antes: string, depois: string): string[] {
  if (alvo.tipo === 'resumo') return fraquezasDoResumo(cv, depois)
  if (alvo.tipo === 'habilidades') return []
  const nova = explicacaoNova(antes, depois)
  return nova ? [`Confira se foi assim mesmo: “${nova}” não estava no texto original.`] : []
}
