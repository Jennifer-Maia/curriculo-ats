/**
 * Importar o CV de um arquivo (ticket 6): tira o texto no próprio navegador (nada é enviado) e
 * segue o fluxo de "colar texto". pdf.js e mammoth só são baixados quando a pessoa escolhe um arquivo.
 */

import { colarPontuacao } from '../dominio/texto'

export type TipoArquivo = 'pdf' | 'docx' | 'doc'

export function tipoDoArquivo(nome: string, mime: string): TipoArquivo | null {
  const n = nome.toLowerCase()
  if (n.endsWith('.pdf') || mime === 'application/pdf') return 'pdf'
  if (n.endsWith('.docx') || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    return 'docx'
  if (n.endsWith('.doc') || mime === 'application/msword') return 'doc'
  return null
}

export class ErroImportar extends Error {}

type ItemPdf = { str: string; transform: number[] }

/** Tolerância (em pontos) para considerar dois pedaços na mesma linha. */
const MESMA_LINHA = 3

/** Remonta as linhas de cada página a partir dos pedaços de texto do pdf.js (posição x/y). */
export function juntarLinhasPdf(paginas: ItemPdf[][]): string {
  return paginas
    .map((itens) => {
      const linhas: { y: number; partes: { x: number; s: string }[] }[] = []
      for (const it of itens) {
        if (!it.str.trim()) continue
        const [, , , , x, y] = it.transform
        const linha = linhas.find((l) => Math.abs(l.y - y) <= MESMA_LINHA)
        if (linha) linha.partes.push({ x, s: it.str })
        else linhas.push({ y, partes: [{ x, s: it.str }] })
      }
      return linhas
        .sort((a, b) => b.y - a.y)
        .map((l) =>
          colarPontuacao(l.partes
            .sort((a, b) => a.x - b.x)
            .reduce((acc, p) => (acc === '' ? p.s : /\s$/.test(acc) ? acc + p.s : `${acc} ${p.s}`), '')
            .replace(/\s+/g, ' ')
            .trim()),
        )
        .join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
}

/**
 * Acrescenta os endereços dos links do PDF: em "LinkedIn • GitHub" o endereço fica escondido no link e
 * não aparece no texto (spec 0018). E-mail e repetidos ficam de fora.
 */
export function comLinks(texto: string, urls: string[]): string {
  const novos = [...new Set(urls)].filter((u) => /^https?:\/\//i.test(u) && !texto.includes(u))
  return texto && novos.length ? `${texto}\n\nLinks do arquivo:\n${novos.join('\n')}` : texto
}

async function textoDoPdf(dados: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(dados) })
  try {
    const doc = await tarefa.promise
    const paginas: ItemPdf[][] = []
    const urls: string[] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const pagina = await doc.getPage(p)
      const conteudo = await pagina.getTextContent()
      for (const a of await pagina.getAnnotations()) if (typeof a.url === 'string') urls.push(a.url)
      paginas.push(conteudo.items.filter((i): i is ItemPdf & typeof i => 'str' in i))
    }
    return comLinks(juntarLinhasPdf(paginas), urls)
  } finally {
    await tarefa.destroy()
  }
}

async function textoDoDocx(dados: ArrayBuffer): Promise<string> {
  const mammoth = await import('mammoth')
  // No navegador o mammoth lê `arrayBuffer`; no Node (testes) lê `buffer`. Mandamos os dois.
  const entrada = { arrayBuffer: dados, buffer: dados } as unknown as Parameters<typeof mammoth.extractRawText>[0]
  const { value } = await mammoth.extractRawText(entrada)
  return value.replace(/\n{3,}/g, '\n\n').trim()
}

/** Texto do arquivo, ou ErroImportar com mensagem para a pessoa. */
export async function extrairTexto(arquivo: File): Promise<string> {
  const tipo = tipoDoArquivo(arquivo.name, arquivo.type)
  if (tipo === 'doc') throw new ErroImportar('Arquivo .doc antigo: abra no Word/Google Docs e salve como .docx ou PDF.')
  if (!tipo) throw new ErroImportar('Use um arquivo PDF ou DOCX.')
  const dados = await arquivo.arrayBuffer()
  let texto: string
  try {
    texto = tipo === 'pdf' ? await textoDoPdf(dados) : await textoDoDocx(dados)
  } catch {
    throw new ErroImportar('Não consegui ler este arquivo. Ele pode estar protegido ou corrompido; tente colar o texto.')
  }
  if (texto.trim().length < 50)
    throw new ErroImportar('Achei pouco ou nenhum texto. Se o PDF for uma imagem (escaneado), copie e cole o texto.')
  return texto
}
