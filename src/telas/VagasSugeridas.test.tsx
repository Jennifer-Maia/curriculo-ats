import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import VagasSugeridas from './VagasSugeridas'
import type { RepositorioSugestoes, VagaSugerida } from '../dados/sugestoes'
import type { RepositorioCv } from '../dados/cv-base'
import type { Cv } from '../dominio/tipos'

const vaga = (id: string, descricao: string, extra: Partial<VagaSugerida> = {}): VagaSugerida => ({
  id,
  cargo: `Engenheiro de Dados ${id}`,
  empresa: `Empresa ${id}`,
  local: 'Pelotas/RS',
  contrato: 'CLT',
  senioridade: 'Pleno',
  link: `https://x.vagas.solides.com.br/vaga/${id}`,
  descricao,
  publicadaEm: '2026-12-04',
  fonte: 'solides',
  salario: '',
  ...extra,
})

const cv = { resumo: 'Databricks e PySpark', habilidades: ['SQL'], experiencias: [], formacao: [] } as unknown as Cv

function montar(lista: VagaSugerida[]) {
  const repo = {
    listar: vi.fn().mockResolvedValue(lista),
    decidir: vi.fn().mockResolvedValue(undefined),
    buscarAgora: vi.fn().mockResolvedValue({ novas: 2, falhas: [] as string[] }),
  } satisfies RepositorioSugestoes
  const repoCv = { carregar: vi.fn().mockResolvedValue({ cv, textoOriginal: '', atualizadoEm: '' }) } as unknown as RepositorioCv
  const aoTrazer = vi.fn()
  render(<VagasSugeridas repo={repo} repoCv={repoCv} aoTrazer={aoTrazer} aoVoltar={vi.fn()} />)
  return { repo, aoTrazer }
}

describe('Vagas sugeridas', () => {
  it('ordena pela nota rápida e mostra o que falta', async () => {
    montar([vaga('1', 'Azure Data Factory e SQL'), vaga('2', 'Databricks, PySpark e SQL')])
    const itens = await screen.findAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Engenheiro de Dados 2')
    expect(itens[0]).toHaveTextContent('Nota rápida 100')
    expect(itens[1]).toHaveTextContent('Nota rápida 33')
    expect(itens[1]).toHaveTextContent('Falta: Azure, Data Factory')
  })

  it('"Não dá match" tira da lista e guarda a decisão', async () => {
    const { repo } = montar([vaga('1', 'SQL')])
    const item = await screen.findByRole('listitem')
    await userEvent.click(within(item).getByRole('button', { name: 'Não dá match' }))
    expect(repo.decidir).toHaveBeenCalledWith('1', 'descartada')
    expect(await screen.findByText(/Nenhuma vaga sugerida/)).toBeInTheDocument()
  })

  it('"Trazer para analisar" entrega a vaga', async () => {
    const v = vaga('1', 'SQL')
    const { aoTrazer } = montar([v])
    await userEvent.click(await screen.findByRole('button', { name: 'Trazer para analisar' }))
    expect(aoTrazer).toHaveBeenCalledWith(v)
  })

  it('tem link para abrir na Sólides', async () => {
    montar([vaga('1', 'SQL')])
    expect(await screen.findByRole('link', { name: 'Abrir na Sólides' })).toHaveAttribute(
      'href',
      'https://x.vagas.solides.com.br/vaga/1',
    )
  })

  it('vaga da Gupy: selo, salário e link "Abrir na Gupy"', async () => {
    montar([
      vaga('gupy:9', 'SQL', { fonte: 'gupy', salario: 'R$ 8.000 a R$ 10.000', link: 'https://e.gupy.io/job/x' }),
      vaga('1', 'SQL'),
    ])
    const [gupy, solides] = await screen.findAllByRole('listitem')
    expect(gupy).toHaveTextContent('Gupy')
    expect(gupy).toHaveTextContent('R$ 8.000 a R$ 10.000')
    expect(within(gupy).getByRole('link', { name: 'Abrir na Gupy' })).toHaveAttribute('href', 'https://e.gupy.io/job/x')
    expect(solides).toHaveTextContent('Sólides')
    expect(within(solides).getByRole('link', { name: 'Abrir na Sólides' })).toBeInTheDocument()
  })

  it('vaga da Joonow: selo e "Abrir na Joonow" (crédito à fonte)', async () => {
    montar([vaga('joonow:a1', 'SQL', { fonte: 'joonow', link: 'https://www.joonow.com/pt-br/vaga/x-a1' })])
    const item = await screen.findByRole('listitem')
    expect(item).toHaveTextContent('Joonow')
    expect(within(item).getByRole('link', { name: 'Abrir na Joonow' })).toHaveAttribute('href', 'https://www.joonow.com/pt-br/vaga/x-a1')
  })

  it('"Buscar agora" avisa quando uma fonte falhou', async () => {
    const { repo } = montar([])
    repo.buscarAgora.mockResolvedValue({ novas: 1, falhas: ['gupy'] })
    await screen.findByText(/Nenhuma vaga sugerida/)
    await userEvent.click(screen.getByRole('button', { name: 'Buscar agora' }))
    expect(await screen.findByText('1 vaga nova. Não consegui buscar na Gupy agora.')).toBeInTheDocument()
  })

  it('"Buscar agora" busca, avisa quantas novas e recarrega', async () => {
    const { repo } = montar([])
    await screen.findByText(/Nenhuma vaga sugerida/)
    await userEvent.click(screen.getByRole('button', { name: 'Buscar agora' }))
    expect(repo.buscarAgora).toHaveBeenCalled()
    expect(await screen.findByText('2 vagas novas.')).toBeInTheDocument()
    expect(repo.listar).toHaveBeenCalledTimes(2)
  })
})
