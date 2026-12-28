import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MeuCvBase from './MeuCvBase'
import type { ClienteIA } from '../ia/cliente'
import { ErroIA } from '../ia/cliente'
import type { RepositorioCv } from '../dados/cv-base'
import type { Cv } from '../dominio/tipos'
import { ErroImportar } from '../importar/extrair-texto'

const textoColado = `Ana Lima — Recife, PE — ana@ex.com
Analista de dados com foco em Power BI.
Analista de Dados, Empresa X (mar/2021 – atual)
- Criei 12 painéis em Power BI
Habilidades: SQL`

const extraido: Cv = {
  contato: { nome: 'Ana Lima', email: 'ana@ex.com', telefone: '', local: 'Recife, PE' },
  resumo: 'Analista de dados com foco em Power BI.',
  experiencias: [
    { cargo: 'Analista de Dados', empresa: 'Empresa X', inicio: '2021-03', fim: null, bullets: ['Criei 12 painéis em Power BI'] },
  ],
  formacao: [],
  habilidades: ['SQL', 'Tableau'],
}

function servicos(salvo: Awaited<ReturnType<RepositorioCv['carregar']>> = null) {
  const ia: ClienteIA = { chamar: vi.fn().mockResolvedValue(extraido) }
  const repo: RepositorioCv = {
    carregar: vi.fn().mockResolvedValue(salvo),
    salvar: vi.fn().mockResolvedValue(undefined),
  }
  return { ia, repo }
}

async function colarESeparar() {
  await userEvent.click(await screen.findByLabelText('Texto do seu currículo'))
  await userEvent.paste(textoColado)
  await userEvent.click(screen.getByRole('button', { name: 'Separar seções' }))
}

describe('Meu CV base', () => {
  it('baixa o CV base em PDF, com o que está na tela', async () => {
    const { ia, repo } = servicos({ cv: extraido, textoOriginal: textoColado, atualizadoEm: '' })
    const exportarPdf = vi.fn().mockResolvedValue(undefined)
    render(<MeuCvBase ia={ia} repo={repo} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Baixar PDF' }))
    expect(exportarPdf).toHaveBeenCalledWith(extraido, 'CV - Ana Lima.pdf')
  })

  it('se o PDF falhar, avisa', async () => {
    const { ia, repo } = servicos({ cv: extraido, textoOriginal: textoColado, atualizadoEm: '' })
    const exportarPdf = vi.fn().mockRejectedValue(new Error('x'))
    render(<MeuCvBase ia={ia} repo={repo} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Baixar PDF' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para gerar o PDF')
  })

  it('sem CV salvo, pede para colar o texto', async () => {
    const { ia, repo } = servicos()
    render(<MeuCvBase ia={ia} repo={repo} />)
    expect(await screen.findByLabelText('Texto do seu currículo')).toBeInTheDocument()
  })

  it('colar e separar chama a IA e mostra as seções para conferir', async () => {
    const { ia, repo } = servicos()
    render(<MeuCvBase ia={ia} repo={repo} />)
    await colarESeparar()
    expect(ia.chamar).toHaveBeenCalledWith('extrair-cv', { texto: textoColado })
    expect(await screen.findByLabelText('Nome')).toHaveValue('Ana Lima')
    expect(screen.getByLabelText('Cargo')).toHaveValue('Analista de Dados')
    expect(screen.getByLabelText('Conquistas (uma por linha)')).toHaveValue('Criei 12 painéis em Power BI')
  })

  it('avisa o que a IA trouxe e não está no texto original', async () => {
    const { ia, repo } = servicos()
    render(<MeuCvBase ia={ia} repo={repo} />)
    await colarESeparar()
    const aviso = await screen.findByRole('region', { name: 'Confira estes pontos' })
    expect(within(aviso).getByText(/Tableau/)).toBeInTheDocument()
  })

  it('salvar grava as edições junto com o texto original', async () => {
    const { ia, repo } = servicos()
    render(<MeuCvBase ia={ia} repo={repo} />)
    await colarESeparar()
    const nome = await screen.findByLabelText('Nome')
    await userEvent.clear(nome)
    await userEvent.type(nome, 'Ana B. Lima')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar CV base' }))
    expect(repo.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ contato: expect.objectContaining({ nome: 'Ana B. Lima' }) }),
      textoColado,
    )
    expect(await screen.findByText('CV base salvo.')).toBeInTheDocument()
  })

  it('com CV salvo, abre direto nas seções e permite reimportar', async () => {
    const { ia, repo } = servicos({ cv: extraido, textoOriginal: textoColado, atualizadoEm: '2026-11-30T10:00:00Z' })
    render(<MeuCvBase ia={ia} repo={repo} />)
    expect(await screen.findByLabelText('Nome')).toHaveValue('Ana Lima')
    await userEvent.click(screen.getByRole('button', { name: 'Reimportar' }))
    expect(screen.getByLabelText('Texto do seu currículo')).toBeInTheDocument()
  })

  it('erro da IA aparece com a mensagem amigável', async () => {
    const { ia, repo } = servicos()
    vi.mocked(ia.chamar).mockRejectedValue(new ErroIA('limite', 'Você chegou ao limite de hoje.'))
    render(<MeuCvBase ia={ia} repo={repo} />)
    await colarESeparar()
    expect(await screen.findByRole('alert')).toHaveTextContent('Você chegou ao limite de hoje.')
  })

  it('importar arquivo: lê o texto, coloca na caixa e segue o fluxo de separar', async () => {
    const { ia, repo } = servicos()
    const extrair = vi.fn().mockResolvedValue(textoColado)
    render(<MeuCvBase ia={ia} repo={repo} extrair={extrair} />)
    const arquivo = new File(['x'], 'cv.pdf', { type: 'application/pdf' })
    await userEvent.upload(await screen.findByLabelText(/Importar PDF ou DOCX/), arquivo)
    expect(extrair).toHaveBeenCalledWith(arquivo)
    expect(screen.getByLabelText('Texto do seu currículo')).toHaveValue(textoColado)
    expect(screen.getByText(/Texto lido de cv.pdf/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Separar seções' }))
    expect(ia.chamar).toHaveBeenCalledWith('extrair-cv', { texto: textoColado })
  })

  it('arquivo que não dá para ler mostra a mensagem', async () => {
    const { ia, repo } = servicos()
    const extrair = vi.fn().mockRejectedValue(new ErroImportar('Use um arquivo PDF ou DOCX.'))
    render(<MeuCvBase ia={ia} repo={repo} extrair={extrair} />)
    await userEvent.upload(await screen.findByLabelText(/Importar PDF ou DOCX/), new File(['x'], 'cv.pdf'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Use um arquivo PDF ou DOCX.')
  })

  it('avisa o que ficou de fora e deixa acrescentar projeto (spec 0018)', async () => {
    const texto = `${textoColado}\nValidador de contratos antes da ingestão`
    const { ia, repo } = servicos({ cv: extraido, textoOriginal: texto, atualizadoEm: '' })
    render(<MeuCvBase ia={ia} repo={repo} />)
    const aviso = await screen.findByRole('region', { name: 'Pode ter ficado de fora' })
    expect(within(aviso).getByText(/Validador de contratos/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar projeto' }))
    await userEvent.type(screen.getByLabelText('Nome do projeto'), 'Validador de contratos antes da ingestão')
    expect(screen.queryByRole('region', { name: 'Pode ter ficado de fora' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar CV base' }))
    expect(repo.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ projetos: [expect.objectContaining({ nome: 'Validador de contratos antes da ingestão' })] }),
      texto,
    )
  })
})
