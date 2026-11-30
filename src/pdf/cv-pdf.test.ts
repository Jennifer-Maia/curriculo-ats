import { describe, expect, it } from 'vitest'
import { gerarPdfCv } from './cv-pdf'
import type { Cv } from '../dominio/tipos'

const cv: Cv = {
  contato: { nome: 'Ana Souza', email: 'ana@ex.com', telefone: '1', local: 'São Paulo' },
  resumo: 'Engenheira de dados com Python e ação em produção.',
  experiencias: [{ cargo: 'Analytics Engineer', empresa: 'WAP', inicio: '2025-05', fim: null, bullets: ['Modelei 157 tabelas'] }],
  formacao: [{ curso: 'ADS', instituicao: 'UNINTER' }],
  habilidades: ['Python', 'SQL'],
}

/** Texto cru do PDF (jsPDF grava o conteúdo sem compressão, 1 byte por caractere WinAnsi). */
async function textoDoPdf(cvTeste: Cv) {
  const blob = await gerarPdfCv(cvTeste)
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { cru: new TextDecoder('windows-1252').decode(bytes), tipo: blob.type }
}

const paginas = (cru: string) => cru.match(/\/Type \/Page\b/g)?.length ?? 0

describe('gerarPdfCv', () => {
  it('gera um PDF com o texto do CV como texto (selecionável), com acentos', async () => {
    const { cru, tipo } = await textoDoPdf(cv)
    expect(tipo).toBe('application/pdf')
    expect(cru.startsWith('%PDF-')).toBe(true)
    for (const t of ['Ana Souza', 'São Paulo', 'RESUMO PROFISSIONAL', 'Analytics Engineer — WAP', 'mai. 2025 – atual', 'Modelei 157 tabelas'])
      expect(cru).toContain(t)
    expect(cru).not.toMatch(/\/Subtype \/Image/)
    expect(paginas(cru)).toBe(1)
  })

  it('quebra linhas longas e cria páginas quando não cabe', async () => {
    const longo = 'Desenvolvi pipelines de dados em Python e SQL para áreas de negócio '.repeat(4).trim()
    const grande: Cv = {
      ...cv,
      experiencias: Array.from({ length: 12 }, (_, i) => ({
        cargo: `Cargo ${i}`,
        empresa: 'Empresa',
        inicio: '2020-01',
        fim: '2021-01',
        bullets: [longo, longo, longo],
      })),
    }
    const { cru } = await textoDoPdf(grande)
    expect(paginas(cru)).toBeGreaterThan(1)
    // nenhuma linha escrita tem o bullet inteiro: foi quebrado
    expect(cru).not.toContain(`(${longo})`)
    expect(cru).toContain('Cargo 11')
  })
})
