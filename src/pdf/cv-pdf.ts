/**
 * Desenha o CV no modelo clássico BR (ticket 14) com jsPDF: texto de verdade (selecionável e legível
 * por ATS), fonte padrão Helvetica, uma coluna, A4. O jsPDF só é baixado quando a pessoa exporta.
 */
import { montarCvClassico, type Bloco } from '../dominio/cv-classico'
import type { Cv } from '../dominio/tipos'

type Doc = import('jspdf').jsPDF

// Medidas em pontos (A4 = 595 × 842).
const MARGEM = 50
const LARGURA = 595 - 2 * MARGEM
const LIMITE_Y = 842 - MARGEM
const RECUO_BULLET = 12
const COR_TEXTO = 20
const COR_SUAVE = 80

const ESTILO: Record<Bloco['tipo'], { tamanho: number; negrito: boolean; antes: number }> = {
  nome: { tamanho: 20, negrito: true, antes: 0 },
  titulo: { tamanho: 11, negrito: false, antes: 2 },
  contato: { tamanho: 9.5, negrito: false, antes: 4 },
  secao: { tamanho: 10.5, negrito: true, antes: 14 },
  item: { tamanho: 10.5, negrito: true, antes: 6 },
  paragrafo: { tamanho: 10, negrito: false, antes: 3 },
  bullet: { tamanho: 10, negrito: false, antes: 2 },
}

const alturaLinha = (tamanho: number) => tamanho * 1.3

export async function gerarPdfCv(cv: Cv): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false })
  doc.setProperties({ title: `Currículo — ${cv.contato.nome}`, author: cv.contato.nome, creator: 'Currículo ATS' })
  desenhar(doc, montarCvClassico(cv))
  return doc.output('blob')
}

function desenhar(doc: Doc, blocos: Bloco[]) {
  let y = MARGEM

  const novaPaginaSePreciso = (altura: number) => {
    if (y + altura > LIMITE_Y) {
      doc.addPage()
      y = MARGEM
    }
  }

  blocos.forEach((b, i) => {
    const e = ESTILO[b.tipo]
    const lh = alturaLinha(e.tamanho)
    doc.setFont('helvetica', e.negrito ? 'bold' : 'normal')
    doc.setFontSize(e.tamanho)
    doc.setTextColor(b.tipo === 'contato' ? COR_SUAVE : COR_TEXTO)
    if (y > MARGEM) y += e.antes

    switch (b.tipo) {
      case 'nome':
      case 'titulo':
      case 'contato': {
        const linhas: string[] = doc.splitTextToSize(b.texto, LARGURA)
        for (const l of linhas) {
          y += lh
          doc.text(l, 595 / 2, y, { align: 'center' })
        }
        break
      }
      case 'secao': {
        // título + linha + espaço para ao menos uma linha do que vem depois
        novaPaginaSePreciso(lh + 6 + alturaLinha(10.5) * 2)
        y += lh
        doc.text(b.texto, MARGEM, y)
        y += 4
        doc.setDrawColor(120)
        doc.setLineWidth(0.6)
        doc.line(MARGEM, y, MARGEM + LARGURA, y)
        break
      }
      case 'item': {
        doc.setFont('helvetica', 'normal')
        const larguraDireita = b.direita ? doc.getTextWidth(b.direita) + 12 : 0
        doc.setFont('helvetica', 'bold')
        const linhas: string[] = doc.splitTextToSize(b.texto, LARGURA - larguraDireita)
        const proximoEhBullet = blocos[i + 1]?.tipo === 'bullet'
        novaPaginaSePreciso(lh * linhas.length + (proximoEhBullet ? alturaLinha(10) : 0))
        y += lh
        const yPrimeira = y
        // título antes da data: é a ordem em que o ATS lê
        linhas.forEach((l, j) => {
          if (j > 0) y += lh
          doc.text(l, MARGEM, y)
        })
        if (b.direita) {
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(COR_SUAVE)
          doc.text(b.direita, MARGEM + LARGURA, yPrimeira, { align: 'right' })
        }
        break
      }
      case 'paragrafo':
      case 'bullet': {
        const recuo = b.tipo === 'bullet' ? RECUO_BULLET : 0
        const linhas: string[] = doc.splitTextToSize(b.texto, LARGURA - recuo)
        linhas.forEach((l, j) => {
          novaPaginaSePreciso(lh)
          y += lh
          if (b.tipo === 'bullet' && j === 0) doc.text('•', MARGEM + 2, y)
          doc.text(l, MARGEM + recuo, y)
        })
        break
      }
    }
  })
}
