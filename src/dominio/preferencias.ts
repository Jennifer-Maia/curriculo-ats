/**
 * Preferências (ticket 7) e "aderência às minhas preferências" (spec, passo 4).
 * Regra simples e explicável: cada critério diz combina / não combina / não sei, com o motivo.
 */
import { normalizar, PALAVRA } from './texto'
import type { ModeloTrabalho } from './tipos'

export type Preferencias = {
  areasAlvo: string[]
  modelos: ModeloTrabalho[]
  salarioMin: number | null
  salarioMax: number | null
  locais: string[]
}

export const PREFERENCIAS_VAZIAS: Preferencias = { areasAlvo: [], modelos: [], salarioMin: null, salarioMax: null, locais: [] }

export const ROTULO_MODELO: Record<ModeloTrabalho, string> = { remoto: 'Remoto', hibrido: 'Híbrido', presencial: 'Presencial' }

export type StatusAderencia = 'combina' | 'nao-combina' | 'nao-sei'
export type ItemAderencia = { criterio: 'modelo' | 'area' | 'local'; status: StatusAderencia; detalhe: string }

type VagaParaAderencia = { cargo: string; modelo: ModeloTrabalho | null; texto: string }

const LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com'])
/** Raiz curta: "engenharia" e "engenheira" viram "engenh". */
const raiz = (p: string) => p.slice(0, 6)
const palavras = (t: string) => [...normalizar(t).matchAll(PALAVRA)].map((m) => m[0])

/** Todas as palavras importantes da área aparecem no texto (comparando pela raiz). */
function contemArea(texto: string, area: string): boolean {
  const doTexto = new Set(palavras(texto).map(raiz))
  const daArea = palavras(area).filter((p) => !LIGACOES.has(p))
  return daArea.length > 0 && daArea.every((p) => doTexto.has(raiz(p)))
}

export function aderencia(p: Preferencias, vaga: VagaParaAderencia) {
  const itens: ItemAderencia[] = []

  if (p.modelos.length) {
    if (!vaga.modelo) itens.push({ criterio: 'modelo', status: 'nao-sei', detalhe: 'A vaga não diz o modelo' })
    else
      itens.push({
        criterio: 'modelo',
        status: p.modelos.includes(vaga.modelo) ? 'combina' : 'nao-combina',
        detalhe: ROTULO_MODELO[vaga.modelo],
      })
  }

  if (p.areasAlvo.length) {
    const achada = p.areasAlvo.find((a) => contemArea(`${vaga.cargo}\n${vaga.texto}`, a))
    itens.push(
      achada
        ? { criterio: 'area', status: 'combina', detalhe: achada }
        : { criterio: 'area', status: 'nao-combina', detalhe: `Fora de: ${p.areasAlvo.join(', ')}` },
    )
  }

  // Local só importa se precisa ir ao escritório.
  if (p.locais.length && vaga.modelo !== 'remoto') {
    const achado = p.locais.find((l) => contemArea(vaga.texto, l))
    itens.push(
      achado
        ? { criterio: 'local', status: 'combina', detalhe: achado }
        : { criterio: 'local', status: 'nao-sei', detalhe: `Não achei ${p.locais.join(', ')} no texto da vaga` },
    )
  }

  return { itens, combina: itens.filter((i) => i.status === 'combina').length, total: itens.length }
}

/** "Dados, Analytics\nBI" → ["Dados", "Analytics", "BI"] (sem vazios nem repetidos, ignorando maiúscula). */
export function listaDeTexto(texto: string): string[] {
  const vistos = new Set<string>()
  return texto
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter((x) => {
      const chave = normalizar(x)
      if (!x || vistos.has(chave)) return false
      vistos.add(chave)
      return true
    })
}
