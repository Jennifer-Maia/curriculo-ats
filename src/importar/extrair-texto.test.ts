import { describe, expect, it } from 'vitest'
import { comLinks, juntarLinhasPdf, tipoDoArquivo } from './extrair-texto'

describe('tipoDoArquivo', () => {
  it('reconhece PDF e DOCX pelo nome ou pelo tipo', () => {
    expect(tipoDoArquivo('cv.PDF', '')).toBe('pdf')
    expect(tipoDoArquivo('x', 'application/pdf')).toBe('pdf')
    expect(tipoDoArquivo('cv.docx', '')).toBe('docx')
    expect(tipoDoArquivo('x', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('docx')
  })
  it('doc antigo e outros formatos não são aceitos', () => {
    expect(tipoDoArquivo('cv.doc', 'application/msword')).toBe('doc')
    expect(tipoDoArquivo('foto.png', 'image/png')).toBe(null)
  })
})

/** Item de texto como o pdf.js devolve (só o que usamos). */
const item = (str: string, x: number, y: number, hasEOL = false) => ({ str, transform: [1, 0, 0, 1, x, y], hasEOL })

describe('juntarLinhasPdf', () => {
  it('junta pedaços da mesma linha e separa linhas pela altura', () => {
    const paginas = [
      [item('Ana', 50, 800), item('Souza', 80, 800), item('Analista de Dados', 50, 780), item('mai. 2025 – atual', 400, 780)],
    ]
    expect(juntarLinhasPdf(paginas)).toBe('Ana Souza\nAnalista de Dados mai. 2025 – atual')
  })

  it('não duplica espaço quando o pedaço já tem espaço, e ignora pedaços vazios', () => {
    const paginas = [[item('Python, ', 50, 700), item('', 90, 700), item('SQL', 100, 700)]]
    expect(juntarLinhasPdf(paginas)).toBe('Python, SQL')
  })

  it('ordena de cima para baixo e separa páginas com linha em branco', () => {
    const paginas = [[item('segunda', 50, 700), item('primeira', 50, 750)], [item('página 2', 50, 800)]]
    expect(juntarLinhasPdf(paginas)).toBe('primeira\nsegunda\n\npágina 2')
  })
})

it('comLinks: acrescenta endereços escondidos, sem repetir nem trazer e-mail', () => {
  const urls = ['https://github.com/ana', 'https://github.com/ana', 'mailto:ana@ex.com', 'https://ana.dev']
  expect(comLinks('Ana • GitHub • https://ana.dev', urls)).toBe('Ana • GitHub • https://ana.dev\n\nLinks do arquivo:\nhttps://github.com/ana')
  expect(comLinks('', urls)).toBe('')
})
