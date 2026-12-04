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
  ...extra,
})

const cv = { resumo: 'Databricks e PySpark', habilidades: ['SQL'], experiencias: [], formacao: [] } as unknown as Cv

function montar(lista: VagaSugerida[]) {
  const repo = {
    listar: vi.fn().mockResolvedValue(lista),
    decidir: vi.fn().mockResolvedValue(undefined),
    buscarAgora: vi.fn().mockResolvedValue(2),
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

  it('"Buscar agora" busca, avisa quantas novas e recarrega', async () => {
    const { repo } = montar([])
    await screen.findByText(/Nenhuma vaga sugerida/)
    await userEvent.click(screen.getByRole('button', { name: 'Buscar agora' }))
    expect(repo.buscarAgora).toHaveBeenCalled()
    expect(await screen.findByText('2 vagas novas.')).toBeInTheDocument()
    expect(repo.listar).toHaveBeenCalledTimes(2)
  })
})
