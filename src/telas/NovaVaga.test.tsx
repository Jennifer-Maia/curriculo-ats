import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import NovaVaga from './NovaVaga'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import type { RepositorioVagas } from '../dados/vagas'
import type { VagaExtraida } from '../dominio/tipos'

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
  const repo: RepositorioVagas = { criar: vi.fn().mockResolvedValue('vaga-1'), listar: vi.fn(), obter: vi.fn() }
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
})
