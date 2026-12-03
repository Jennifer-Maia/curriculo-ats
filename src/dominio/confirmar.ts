/**
 * Confirmar fatos (spec 0005): a pessoa diz o que é verdade, o que sabe pouco e o que não tem.
 * Só "sim" e "pouco" viram fato; o texto novo passa de novo pela checagem "nunca inventar".
 */
import type { Sugestao } from './adaptar'
import { textoDoCv } from './nota-regras'
import { checarSugestao } from './nunca-inventar'
import { contemTermo } from './texto'
import type { Cv } from './tipos'

export type Nivel = 'sim' | 'pouco' | 'nao'
export type RespostaFato = { nivel: Nivel; detalhe: string }
/** Chave = o termo que faltou (como em `faltando`). */
export type Respostas = Record<string, RespostaFato>

/** Limite da resposta na ação de IA `reescrever-com-resposta`. */
export const MAXIMO_RESPOSTA = 500

const linhas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)

const fatosDe = (s: Sugestao, r: Respostas) => s.faltando.filter((t) => r[t] && r[t].nivel !== 'nao')

/** Entrada da ação `reescrever-com-resposta`. */
export function pedidoDeReescrita(cv: Cv, s: Sugestao, r: Respostas) {
  const negados = s.faltando.filter((t) => r[t]?.nivel === 'nao')
  const fatos = fatosDe(s, r).map((t) => {
    const detalhe = r[t].detalhe.trim()
    return `${t}: ${r[t].nivel === 'sim' ? 'é verdade' : 'sei só um pouco, nível básico'}${detalhe ? ` (${detalhe})` : ''}`
  })
  return {
    cv,
    antes: s.depois,
    problema: [
      'O item cita coisas que não estavam no CV. Reescreva com naturalidade, sem exagerar o que a pessoa sabe pouco.',
      ...(negados.length ? [`Tire totalmente do texto, porque a pessoa não tem: ${negados.join(', ')}.`] : []),
    ].join(' '),
    pergunta: `Isto é verdade? ${s.faltando.join(', ')}`,
    resposta: fatos.length ? fatos.join('; ') : 'Não tenho nenhum desses itens.',
  }
}

/** Habilidades são uma lista: dá para resolver sem IA. */
export function reescreverHabilidades(s: Sugestao, r: Respostas): string {
  return linhas(s.depois)
    .flatMap((h) => {
      const nivel = r[h]?.nivel
      if (nivel === 'nao') return []
      return [nivel === 'pouco' ? `${h} (básico)` : h]
    })
    .join('\n')
}

/** Sugestão com o texto novo, conferida contra o CV + o que a pessoa confirmou. */
export function aplicarRespostas(cv: Cv, textoOriginal: string, s: Sugestao, r: Respostas, novo: string): Sugestao {
  const depois = novo.trim()
  if (!depois) throw new Error('Texto vazio')
  const fatos = fatosDe(s, r).flatMap((t) => [t, `${t} (básico)`, r[t].detalhe])
  const fonte = [textoDoCv(cv), textoOriginal, ...fatos].join('\n')
  const faltando =
    s.alvo.tipo === 'habilidades'
      ? linhas(depois).filter((h) => !contemTermo(fonte, h))
      : checarSugestao(fonte, depois).faltando.map((f) => f.valor)
  const { editado: _descartado, ...resto } = s
  return { ...resto, depois, faltando, estado: faltando.length ? 'bloqueada' : 'pendente' }
}
