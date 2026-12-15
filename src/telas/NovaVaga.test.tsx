import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import NovaVaga from './NovaVaga'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import type { RepositorioVagas } from '../dados/vagas'
import type { VagaExtraida } from '../dominio/tipos'
import type { BuscadorVaga } from '../ia/cliente'

const textoVaga = `Analista de Dados Pleno — Empresa X (híbrido, São Paulo)
Requisitos: SQL avançado, Power BI. Desejável: Python.
Nossos valores: diversidade e colaboração.`

const extraida: VagaExtraida = {
  cargo: 'Analista de Dados Pleno',
  empresa: 'Empresa X',
  modelo: 'hibrido',
  obrigatorios: ['SQL avançado', 'Power BI'],
  desejaveis: ['Python'],
  palavrasChave: ['SQL', 'Power BI', 'Python'],
  valores: ['diversidade', 'colaboração'],
}

function servicos() {
  const ia: ClienteIA = { chamar: vi.fn().mockResolvedValue(extraida) }
  const repo: RepositorioVagas = { criar: vi.fn().mockResolvedValue('vaga-1'), listar: vi.fn(), obter: vi.fn(), excluir: vi.fn() }
  return { ia, repo }
}

async function colarELer(link = '') {
  await userEvent.click(screen.getByLabelText('Texto da vaga'))
  await userEvent.paste(textoVaga)
  if (link) await userEvent.type(screen.getByLabelText('Link da vaga (opcional)'), link)
  await userEvent.click(screen.getByRole('button', { name: 'Ler vaga' }))
}

describe('Nova vaga', () => {
  it('colar e ler chama a IA e mostra os dados para conferir', async () => {
    const { ia, repo } = servicos()
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={vi.fn()} />)
    await colarELer()
    expect(ia.chamar).toHaveBeenCalledWith('extrair-vaga', { texto: textoVaga })
    expect(await screen.findByLabelText('Cargo')).toHaveValue('Analista de Dados Pleno')
    expect(screen.getByLabelText('Modelo de trabalho')).toHaveValue('hibrido')
    expect(screen.getByLabelText('Requisitos obrigatórios (um por linha)')).toHaveValue('SQL avançado\nPower BI')
  })

  it('salvar grava a vaga editada com texto e link, e avisa quem chamou', async () => {
    const { ia, repo } = servicos()
    const aoSalvar = vi.fn()
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={aoSalvar} />)
    await colarELer('https://exemplo.com/vaga/1')
    const empresa = await screen.findByLabelText('Empresa')
    await userEvent.clear(empresa)
    await userEvent.type(empresa, 'Empresa X S.A.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar vaga' }))
    expect(repo.criar).toHaveBeenCalledWith({
      ...extraida,
      empresa: 'Empresa X S.A.',
      texto: textoVaga,
      link: 'https://exemplo.com/vaga/1',
    })
    expect(aoSalvar).toHaveBeenCalledWith('vaga-1')
  })

  it('nome da vaga digitado prevalece sobre o cargo que a IA leu', async () => {
    const { ia, repo } = servicos()
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome da vaga (opcional)'), 'Engenheiro de Dados Pleno')
    await colarELer()
    expect(await screen.findByLabelText('Cargo')).toHaveValue('Engenheiro de Dados Pleno')
  })

  it('texto inicial (ex.: vindo do Compartilhar) já aparece preenchido', () => {
    const { ia, repo } = servicos()
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={vi.fn()} textoInicial="vaga compartilhada" linkInicial="https://x.com/v" />)
    expect(screen.getByLabelText('Texto da vaga')).toHaveValue('vaga compartilhada')
    expect(screen.getByLabelText('Link da vaga (opcional)')).toHaveValue('https://x.com/v')
  })

  it('erro da IA aparece com a mensagem amigável', async () => {
    const { ia, repo } = servicos()
    vi.mocked(ia.chamar).mockRejectedValue(new ErroIA('ocupada', 'A IA gratuita está sobrecarregada agora.'))
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={vi.fn()} />)
    await colarELer()
    expect(await screen.findByRole('alert')).toHaveTextContent('sobrecarregada')
  })

  it('veio só o link pelo Compartilhar: pede para colar a descrição', () => {
    const { ia, repo } = servicos()
    render(<NovaVaga ia={ia} repo={repo} aoSalvar={vi.fn()} linkInicial="https://www.linkedin.com/jobs/view/1" />)
    expect(screen.getByText(/só o link/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Abrir a vaga/ })).toHaveAttribute('href', 'https://www.linkedin.com/jobs/view/1')
    expect(screen.getByLabelText('Link da vaga (opcional)')).toHaveValue('https://www.linkedin.com/jobs/view/1')
  })
  describe('vaga pelo link', () => {
    const linkLinkedIn = 'https://www.linkedin.com/jobs/view/1'
    const buscada = { cargo: 'Analista de Dados Pleno', empresa: 'Empresa X', texto: textoVaga, link: 'https://www.linkedin.com/jobs/view/1/' }

    it('veio só o link do LinkedIn: busca a vaga sozinho, preenche o texto e já lê', async () => {
      const { ia, repo } = servicos()
      const buscador: BuscadorVaga = { buscar: vi.fn().mockResolvedValue(buscada) }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} linkInicial={linkLinkedIn} />)
      expect(screen.getByText(/Buscando a vaga pelo link/)).toBeInTheDocument()
      expect(await screen.findByLabelText('Cargo')).toHaveValue('Analista de Dados Pleno')
      expect(buscador.buscar).toHaveBeenCalledWith(linkLinkedIn)
      expect(ia.chamar).toHaveBeenCalledWith('extrair-vaga', { texto: textoVaga })
    })

    it('salva com o texto e o link que a busca trouxe', async () => {
      const { ia, repo } = servicos()
      const buscador: BuscadorVaga = { buscar: vi.fn().mockResolvedValue(buscada) }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} linkInicial={linkLinkedIn} />)
      await userEvent.click(await screen.findByRole('button', { name: 'Salvar vaga' }))
      expect(repo.criar).toHaveBeenCalledWith(expect.objectContaining({ texto: textoVaga, link: buscada.link }))
    })

    it('se a busca falhar, mostra o motivo e mantém o caminho de colar', async () => {
      const { ia, repo } = servicos()
      const buscador: BuscadorVaga = {
        buscar: vi.fn().mockRejectedValue(new ErroIA('nao_encontrou', 'Não deu para buscar essa vaga no LinkedIn agora.')),
      }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} linkInicial={linkLinkedIn} />)
      expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para buscar essa vaga')
      expect(screen.getByRole('link', { name: /Abrir a vaga/ })).toBeInTheDocument()
      expect(screen.getByLabelText('Texto da vaga')).toHaveValue('')
      expect(ia.chamar).not.toHaveBeenCalled()
    })

    it('link de qualquer site também busca sozinho', async () => {
      const { ia, repo } = servicos()
      const outro = 'https://empresa.vagas.solides.com.br/vaga/967052'
      const buscador: BuscadorVaga = { buscar: vi.fn().mockResolvedValue({ ...buscada, link: outro }) }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} linkInicial={outro} />)
      expect(await screen.findByLabelText('Cargo')).toHaveValue('Analista de Dados Pleno')
      expect(buscador.buscar).toHaveBeenCalledWith(outro)
    })

    it('o cargo que veio da página tem prioridade sobre o que a IA leu', async () => {
      const { ia, repo } = servicos()
      const buscador: BuscadorVaga = { buscar: vi.fn().mockResolvedValue({ ...buscada, cargo: 'Engenheira de Dados Sênior' }) }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} linkInicial={linkLinkedIn} />)
      expect(await screen.findByLabelText('Cargo')).toHaveValue('Engenheira de Dados Sênior')
    })

    it('texto que não é link não ativa "Buscar pelo link"', async () => {
      const { ia, repo } = servicos()
      render(<NovaVaga ia={ia} repo={repo} buscador={{ buscar: vi.fn() }} aoSalvar={vi.fn()} />)
      await userEvent.type(screen.getByLabelText('Link da vaga (opcional)'), 'vaga de dados')
      expect(screen.getByRole('button', { name: 'Buscar pelo link' })).toBeDisabled()
    })

    it('link colado à mão: botão "Buscar pelo link" busca e lê', async () => {
      const { ia, repo } = servicos()
      const buscador: BuscadorVaga = { buscar: vi.fn().mockResolvedValue(buscada) }
      render(<NovaVaga ia={ia} repo={repo} buscador={buscador} aoSalvar={vi.fn()} />)
      const botao = screen.getByRole('button', { name: 'Buscar pelo link' })
      expect(botao).toBeDisabled()
      const gupy = 'https://empresa.gupy.io/jobs/123'
      await userEvent.type(screen.getByLabelText('Link da vaga (opcional)'), gupy)
      await userEvent.click(botao)
      expect(await screen.findByLabelText('Cargo')).toHaveValue('Analista de Dados Pleno')
      expect(buscador.buscar).toHaveBeenCalledWith(gupy)
    })
  })
})
