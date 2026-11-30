/**
 * Modelo "clássico BR" (ticket 14): uma coluna, sem tabelas nem imagens, para ATS ler sem erro.
 * Ordem inspirada na estrutura do CV do JobStep (só a ordem das seções; o visual é nosso).
 * Este módulo só decide O QUE vai no PDF; quem desenha é src/pdf/cv-pdf.ts.
 */
import type { Cv } from './tipos'

export type Bloco =
  | { tipo: 'nome' | 'contato' | 'secao' | 'paragrafo' | 'bullet'; texto: string }
  /** Linha em negrito com algo alinhado à direita (período/conclusão). */
  | { tipo: 'item'; texto: string; direita: string }

const MESES = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']

/** "2025-05" → "mai. 2025". Outro formato fica como veio. */
export function mesAno(data: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(data.trim())
  const mes = m ? Number(m[2]) : 0
  return m && mes >= 1 && mes <= 12 ? `${MESES[mes - 1]} ${m[1]}` : data.trim()
}

export const periodo = (inicio: string, fim: string | null) => `${mesAno(inicio)} – ${fim ? mesAno(fim) : 'atual'}`

/** Caracteres além do Latin-1 que a fonte padrão do PDF (WinAnsi) tem. */
const EXTRAS_WINANSI = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')

/**
 * Deixa o texto só com o que a fonte padrão do PDF consegue escrever (senão o PDF sai com lixo).
 * Acentos do português ficam; seta vira "->"; emoji e afins saem.
 */
export function paraWinAnsi(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/\s/g, ' ')
    .split('')
    .filter((c) => {
      const n = c.charCodeAt(0)
      return (n >= 0x20 && n <= 0x7e) || (n >= 0xa0 && n <= 0xff) || EXTRAS_WINANSI.has(c)
    })
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim()
}

export function montarCvClassico(cv: Cv): Bloco[] {
  const blocos: Bloco[] = []
  const add = (b: Bloco) => {
    const texto = paraWinAnsi(b.texto)
    if (!texto) return
    blocos.push(b.tipo === 'item' ? { ...b, texto, direita: paraWinAnsi(b.direita) } : { ...b, texto })
  }
  const secao = (titulo: string) => add({ tipo: 'secao', texto: titulo })
  const titulo = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' — ')

  const c = cv.contato
  add({ tipo: 'nome', texto: c.nome })
  add({ tipo: 'contato', texto: [c.local, c.telefone, c.email, c.linkedin ?? ''].map((x) => x.trim()).filter(Boolean).join(' · ') })

  if (cv.resumo.trim()) {
    secao('RESUMO PROFISSIONAL')
    add({ tipo: 'paragrafo', texto: cv.resumo })
  }

  if (cv.formacao.length) {
    secao('FORMAÇÃO ACADÊMICA')
    for (const f of cv.formacao) add({ tipo: 'item', texto: titulo(f.curso, f.instituicao), direita: mesAno(f.conclusao ?? '') })
  }

  if (cv.experiencias.length) {
    secao('EXPERIÊNCIA PROFISSIONAL')
    for (const e of cv.experiencias) {
      add({ tipo: 'item', texto: titulo(e.cargo, e.empresa), direita: periodo(e.inicio, e.fim) })
      for (const b of e.bullets) add({ tipo: 'bullet', texto: b })
    }
  }

  const habilidades = cv.habilidades.map(paraWinAnsi).filter(Boolean)
  if (habilidades.length) {
    secao('COMPETÊNCIAS')
    add({ tipo: 'paragrafo', texto: habilidades.join(' • ') })
  }

  const idiomas = (cv.idiomas ?? []).map(paraWinAnsi).filter(Boolean)
  if (idiomas.length) {
    secao('IDIOMAS')
    add({ tipo: 'paragrafo', texto: idiomas.join(' • ') })
  }

  return blocos
}

/** "CV - Ana Souza - Empresa Y.pdf" (sem caracteres que celular/Windows recusam em nome de arquivo). */
export function nomeArquivoPdf(nome: string, empresa: string): string {
  const limpo = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `${['CV', limpo(nome), limpo(empresa)].filter(Boolean).join(' - ')}.pdf`
}
