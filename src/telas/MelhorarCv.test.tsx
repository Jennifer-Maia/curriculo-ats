import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MelhorarCv from './MelhorarCv'
import type { ClienteIA } from '../ia/cliente'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioMelhorias, RodadaMelhorias } from '../dados/melhorias'
import type { Cv, MelhoriaPlanaIA } from '../dominio/tipos'
import type { Melhoria } from '../dominio/melhorar'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'a@b.c', telefone: '1', local: 'SP' },
  resumo: 'Analista de dados.',
  experiencias: [
    { cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Responsável por chamados de suporte', 'Criei 3 painéis'] },
  ],
  formacao: [{ curso: 'SI', instituicao: 'USP' }],
  habilidades: ['SQL', 'Python', 'Git', 'Excel', 'Power BI'],
}

const itensIA: MelhoriaPlanaIA[] = [
  {
    tipo: 'bullet',
    experiencia: 0,
    bullet: 0,
    problema: 'Começo fraco e sem número',
    depois: 'Atendi chamados de suporte',
    pergunta: 'Quantos chamados por semana, em média?',
  },
  { tipo: 'resumo', experiencia: -1, bullet: -1, problema: 'Resumo curto', depois: 'Analista de dados com 50 painéis.', pergunta: '' },
]

function servicos(salva: RodadaMelhorias | null = null) {
  const ia: ClienteIA = {
    chamar: vi.fn(async (acao: string) =>
      acao === 'melhorar-cv' ? { itens: itensIA } : { depois: 'Atendi cerca de 40 chamados de suporte por semana' },
    ) as ClienteIA['chamar'],
  }
  const repoCv: RepositorioCv = {
    carregar: vi.fn().mockResolvedValue({ cv, textoOriginal: 'texto original', atualizadoEm: '' }),
    salvar: vi.fn().mockResolvedValue(undefined),
  }
  const repoMelhorias: RepositorioMelhorias = {
    carregar: vi.fn().mockResolvedValue(salva),
    criar: vi.fn(async (itens: Melhoria[]) => ({ id: 'r1', itens: itens.map((m, i) => ({ ...m, id: `m${i}` })) })),
    atualizar: vi.fn().mockResolvedValue(undefined),
  }
  return { ia, repoCv, repoMelhorias }
}

async function gerar(s: ReturnType<typeof servicos>) {
  render(<MelhorarCv {...s} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Gerar melhorias' }))
  return screen.findAllByRole('article')
}

describe('Tela Melhorar CV base', () => {
  it('mostra o diagnóstico por seção sem chamar a IA', async () => {
    const s = servicos()
    render(<MelhorarCv {...s} />)
    const diag = await screen.findByRole('region', { name: 'Diagnóstico' })
    expect(within(diag).getByText(/Resumo curto/)).toBeInTheDocument()
    expect(within(diag).getByText(/Começa de forma fraca/)).toBeInTheDocument()
    expect(within(diag).getByText(/Falta o link do LinkedIn/)).toBeInTheDocument()
    expect(s.ia.chamar).not.toHaveBeenCalled()
  })

  it('gerar manda CV e achados para a IA e salva a rodada', async () => {
    const s = servicos()
    await gerar(s)
    expect(s.ia.chamar).toHaveBeenCalledWith('melhorar-cv', {
      cv,
      achados: expect.arrayContaining([expect.stringMatching(/^\[exp 0, bullet 0\] Começa de forma fraca/)]),
    })
    expect(s.repoMelhorias.criar).toHaveBeenCalled()
    expect(screen.getByText('Experiência: 0 de 1')).toBeInTheDocument()
  })

  it('número inventado vem bloqueado', async () => {
    const [, resumo] = await gerar(servicos())
    expect(within(resumo).getByText(/Precisa de confirmação/)).toHaveTextContent('50')
  })

  it('aceitar grava no CV base e atualiza o progresso', async () => {
    const s = servicos()
    const [bullet] = await gerar(s)
    await userEvent.click(within(bullet).getByRole('button', { name: 'Aceitar' }))
    expect(s.repoCv.salvar).toHaveBeenCalledWith(
      expect.objectContaining({
        experiencias: [expect.objectContaining({ bullets: ['Atendi chamados de suporte', 'Criei 3 painéis'] })],
      }),
      'texto original',
    )
    expect(screen.getByText('Experiência: 1 de 1')).toBeInTheDocument()
    expect(s.repoMelhorias.atualizar).toHaveBeenCalledWith('r1', expect.arrayContaining([expect.objectContaining({ estado: 'aceita' })]))
  })

  it('recusar depois de aceitar devolve o texto antigo ao CV base', async () => {
    const s = servicos()
    const [bullet] = await gerar(s)
    await userEvent.click(within(bullet).getByRole('button', { name: 'Aceitar' }))
    await userEvent.click(within(bullet).getByRole('button', { name: 'Recusar' }))
    expect(s.repoCv.salvar).toHaveBeenLastCalledWith(
      expect.objectContaining({
        experiencias: [expect.objectContaining({ bullets: ['Responsável por chamados de suporte', 'Criei 3 painéis'] })],
      }),
      'texto original',
    )
  })

  it('responder a pergunta reescreve com o número que a pessoa deu', async () => {
    const s = servicos()
    const [bullet] = await gerar(s)
    expect(within(bullet).getByText('Quantos chamados por semana, em média?')).toBeInTheDocument()
    await userEvent.type(within(bullet).getByLabelText('Sua resposta'), 'uns 40')
    await userEvent.click(within(bullet).getByRole('button', { name: 'Reescrever com minha resposta' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith('reescrever-com-resposta', {
      cv,
      antes: 'Responsável por chamados de suporte',
      problema: 'Começo fraco e sem número',
      pergunta: 'Quantos chamados por semana, em média?',
      resposta: 'uns 40',
    })
    expect(await within(bullet).findByText('Atendi cerca de 40 chamados de suporte por semana')).toBeInTheDocument()
    expect(within(bullet).queryByText(/Precisa de confirmação/)).not.toBeInTheDocument()
    expect(within(bullet).getByRole('button', { name: 'Aceitar' })).toBeInTheDocument()
  })

  it('"Pedir ajuste" refaz o item com o pedido; se já estava aceito, o CV base volta ao texto antigo', async () => {
    const s = servicos()
    const [bullet] = await gerar(s)
    await userEvent.click(within(bullet).getByRole('button', { name: 'Aceitar' }))
    vi.mocked(s.ia.chamar).mockResolvedValue({ depois: 'Atendi os chamados de suporte da equipe' })
    await userEvent.click(within(bullet).getByRole('button', { name: 'Pedir ajuste' }))
    await userEvent.type(within(bullet).getByLabelText('O que ajustar?'), 'mais claro')
    await userEvent.click(within(bullet).getByRole('button', { name: 'Refazer' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith(
      'reescrever-com-resposta',
      expect.objectContaining({ antes: 'Atendi chamados de suporte', resposta: 'mais claro' }),
    )
    expect(await within(bullet).findByText('Atendi os chamados de suporte da equipe')).toBeInTheDocument()
    expect(within(bullet).getByRole('button', { name: 'Aceitar' })).toBeInTheDocument()
    expect(s.repoCv.salvar).toHaveBeenLastCalledWith(
      expect.objectContaining({
        experiencias: [expect.objectContaining({ bullets: ['Responsável por chamados de suporte', 'Criei 3 painéis'] })],
      }),
      'texto original',
    )
  })

  it('rodada salva aparece ao abrir', async () => {
    const salva: RodadaMelhorias = {
      id: 'r1',
      itens: [
        {
          id: 'm0',
          alvo: { tipo: 'resumo' },
          secao: 'resumo',
          antes: cv.resumo,
          depois: 'Analista de dados com SQL e Python.',
          motivo: 'Resumo curto',
          ganho: 0,
          estado: 'pendente',
          faltando: [],
          pergunta: '',
        },
      ],
    }
    render(<MelhorarCv {...servicos(salva)} />)
    expect(await screen.findByText('Resumo: 0 de 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gerar de novo' })).toBeInTheDocument()
  })

  it('sem CV base, orienta a cadastrar', async () => {
    const s = servicos()
    vi.mocked(s.repoCv.carregar).mockResolvedValue(null)
    render(<MelhorarCv {...s} />)
    expect(await screen.findByText(/Cadastre seu CV base/)).toBeInTheDocument()
  })
})
