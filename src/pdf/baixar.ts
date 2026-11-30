import type { Cv } from '../dominio/tipos'
import { gerarPdfCv } from './cv-pdf'

/** Gera o PDF e entrega como download (no Android, vai para Downloads). */
export async function baixarPdfCv(cv: Cv, nomeArquivo: string): Promise<void> {
  const blob = await gerarPdfCv(cv)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
