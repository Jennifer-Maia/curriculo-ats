/**
 * Confirmar fatos (spec 0005): a pessoa diz o que é verdade, o que sabe pouco e o que não tem.
 * Só "sim" e "pouco" viram fato; o texto novo passa de novo pela checagem "nunca inventar".
 */
import type { Sugestao } from './adaptar'
import { textoDoCv } from './nota-regras'
import { checarSugestao, ehPalavraDeNivel } from './nunca-inventar'
import { textoFinal } from './adaptar'
import { autoriaExagerada, ehAutoria, mesmaAutoria } from './autoria'
import { fraquezasDoResumo, termosDeOutraExperiencia } from './coerencia'
import { contemTermo, semMarcador } from './texto'
import type { Cv, Vaga } from './tipos'

export type Nivel = 'sim' | 'pouco' | 'nao'
export type RespostaFato = { nivel: Nivel; detalhe: string }
/** Chave = o termo que faltou (como em `faltando`). */
export type Respostas = Record<string, RespostaFato>

/** Limite da resposta na ação de IA `reescrever-com-resposta`. */
export const MAXIMO_RESPOSTA = 500

const linhas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)

const fatosDe = (s: Sugestao, r: Respostas) => s.faltando.filter((t) => r[t] && r[t].nivel !== 'nao')

/** O que pode entrar no texto: palavra de nível só com "É verdade"; o resto com "É verdade" ou "Sei um pouco". */
const liberadosDe = (s: Sugestao, r: Respostas) =>
  fatosDe(s, r).filter((t) => !ehPalavraDeNivel(t) || r[t].nivel === 'sim')

/** Entrada da ação `reescrever-com-resposta`. */
export function pedidoDeReescrita(cv: Cv, s: Sugestao, r: Respostas, comentario = '') {
  const emEquipe = s.faltando.filter((t) => ehAutoria(t) && r[t] && r[t].nivel !== 'sim')
  const negados = s.faltando.filter((t) => r[t]?.nivel === 'nao' && !ehAutoria(t))
  const fatos = fatosDe(s, r).filter((t) => !emEquipe.includes(t)).map((t) => {
    const detalhe = r[t].detalhe.trim()
    return `${t}: ${r[t].nivel === 'sim' ? 'é verdade' : 'sei só um pouco, nível básico'}${detalhe ? ` (${detalhe})` : ''}`
  })
  return {
    cv,
    antes: s.depois,
    problema: [
      'O item cita coisas que não estavam no CV. Reescreva com naturalidade, sem exagerar o que a pessoa sabe pouco.',
      ...(negados.length ? [`Tire totalmente do texto, porque a pessoa não tem: ${negados.join(', ')}.`] : []),
      ...(emEquipe.length
        ? [`Foi trabalho em equipe: diga que a pessoa ajudou, participou ou colaborou, nunca que fez sozinha. Trecho: ${emEquipe.join('; ')}.`]
        : []),
    ].join(' '),
    pergunta: `Isto é verdade? ${s.faltando.join(', ')}`,
    resposta: [
      [...fatos, ...(emEquipe.length ? ['fiz em equipe, não sozinha'] : [])].join('; ') || 'Não tenho nenhum desses itens.',
      comentario.trim(),
    ]
      .filter(Boolean)
      .join('. Comentário: '),
  }
}

/** Limite do pedido de ajuste (cabe na resposta da ação `reescrever-com-resposta`). */
export const MAXIMO_AJUSTE = 300

/** Entrada da ação `reescrever-com-resposta` para "Pedir ajuste" (spec 0012). */
export function pedidoDeAjuste(cv: Cv, s: Sugestao, pedido: string) {
  return {
    cv,
    antes: textoFinal(s),
    problema:
      'A pessoa pediu um ajuste neste texto. Siga o pedido, sem inventar fatos e sem palavras de nível ' +
      '(especialista, avançado, sólida experiência…) que o CV não use.',
    pergunta: 'O que ajustar neste texto?',
    resposta: pedido.trim().slice(0, MAXIMO_AJUSTE),
  }
}

/** Sugestão com o texto refeito pelo ajuste; fatos já confirmados antes continuam valendo. */
export function aplicarAjuste(cv: Cv, textoOriginal: string, s: Sugestao, confirmados: Respostas, novo: string, fatos = ''): Sugestao {
  return aplicarRespostas(cv, textoOriginal, { ...s, faltando: Object.keys(confirmados) }, confirmados, novo, fatos)
}

/** Pedido para refazer um resumo fraco (spec 0020); null se ele já está bom. */
export function pedidoDeResumoForte(cv: Cv, vaga: Pick<Vaga, 'cargo' | 'obrigatorios'>, s: Sugestao) {
  const fraquezas = s.alvo.tipo === 'resumo' ? fraquezasDoResumo(cv, s.depois) : []
  if (fraquezas.length === 0) return null
  return {
    cv,
    antes: s.depois,
    problema: fraquezas.join(' '),
    pergunta: `Como deixar o resumo forte e verdadeiro para a vaga ${vaga.cargo}? Ela pede: ${vaga.obrigatorios.join('; ')}`,
    resposta:
      'Escreva de 3 a 4 frases (50 a 90 palavras): o que já faço e com quais ferramentas; 1 ou 2 resultados com número, ' +
      'copiados do CV com o mesmo papel (participei continua participei); o que mais atende à vaga. ' +
      'Não diga que estou em transição, buscando vaga ou começando.',
  }
}

/** Fica com o resumo refeito só se ele melhorou e não trouxe nada a confirmar. */
export function melhorResumo(cv: Cv, atual: Sugestao, refeito: Sugestao): Sugestao {
  const melhorou = fraquezasDoResumo(cv, refeito.depois).length < fraquezasDoResumo(cv, atual.depois).length
  return melhorou && refeito.estado !== 'bloqueada' ? refeito : atual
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
export function aplicarRespostas(cv: Cv, textoOriginal: string, s: Sugestao, r: Respostas, novo: string, fatosAnteriores = ''): Sugestao {
  const depois = semMarcador(novo).trim()
  if (!depois) throw new Error('Texto vazio')
  const fatos = liberadosDe(s, r).flatMap((t) => [t, `${t} (básico)`, r[t].detalhe])
  const fonte = [textoDoCv(cv), textoOriginal, ...fatos].join('\n')
  const autoriaConfirmada = Object.keys(r).filter((t) => ehAutoria(t) && r[t].nivel === 'sim')
  const faltando =
    s.alvo.tipo === 'habilidades'
      ? linhas(depois).filter((h) => !contemTermo(fonte, h))
      : [
          ...checarSugestao(fonte, depois).faltando.map((f) => f.valor),
          ...(s.alvo.tipo === 'bullet'
            ? termosDeOutraExperiencia(cv, s.alvo.experiencia, depois, [fatosAnteriores, ...fatos].join('\n'))
            : []),
          ...autoriaExagerada(cv, s.antes, depois).filter((t) => !autoriaConfirmada.some((c) => mesmaAutoria(t, c))),
        ]
  const { editado: _descartado, ...resto } = s
  return { ...resto, depois, faltando, estado: faltando.length ? 'bloqueada' : 'pendente' }
}
