import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { ErroImportar, extrairTexto } from './extrair-texto'

/** Monta um .docx mínimo, com um parágrafo por linha. */
async function docx(linhas: string[]): Promise<File> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  )
  const corpo = linhas.map((l) => `<w:p><w:r><w:t xml:space="preserve">${l}</w:t></w:r></w:p>`).join('')
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${corpo}</w:body></w:document>`,
  )
  const bytes = await zip.generateAsync({ type: 'arraybuffer' })
  return new File([bytes], 'cv.docx')
}

describe('extrairTexto (arquivos de verdade)', () => {
  it('lê um DOCX com acentos, um parágrafo por linha', async () => {
    const texto = await extrairTexto(
      await docx(['Ana Souza — São Paulo', 'Engenheira de dados com Python e SQL.', 'Experiência: Analista na Empresa Ação'])
    )
    expect(texto).toContain('Ana Souza — São Paulo')
    expect(texto).toContain('Experiência: Analista na Empresa Ação')
    expect(texto.split(/\n+/)).toHaveLength(3)
  })

  it('DOCX quase vazio avisa', async () => {
    await expect(extrairTexto(await docx(['Oi']))).rejects.toThrow(ErroImportar)
  })

  it('arquivo corrompido avisa em vez de quebrar', async () => {
    await expect(extrairTexto(new File([new Uint8Array([1, 2, 3])], 'cv.docx'))).rejects.toThrow(/Não consegui ler/)
  })

  it('.doc antigo e imagem: mensagem clara', async () => {
    await expect(extrairTexto(new File(['x'], 'cv.doc'))).rejects.toThrow(/salve como .docx/)
    await expect(extrairTexto(new File(['x'], 'cv.png', { type: 'image/png' }))).rejects.toThrow(/PDF ou DOCX/)
  })
})
