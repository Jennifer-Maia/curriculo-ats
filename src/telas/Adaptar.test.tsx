import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Adaptar from './Adaptar'
import type { ClienteIA } from '../ia/cliente'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { Adaptacao, RepositorioAdaptacoes } from '../dados/adaptacoes'
import type { Cv, SugestaoPlanaIA } from '../dominio/tipos'
import type { Sugestao } from '../dominio/adaptar'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { Candidatura } from '../dominio/candidaturas'
import type { RepositorioFatos } from '../dados/fatos'
import type { Fato } from '../dominio/fatos'

const cv: Cv = {
  contato: { nome: 'Ana', email: 'ana@ex.com', telefone: '1', local: 'SP' },
  resumo: 'Analista de dados com Python.',
  experiencias: [
    { cargo: 'Analista', empresa: 'X', inicio: '2021-03', fim: null, bullets: ['Cargas com Python', 'Painéis para 3 áreas'] },
  ],
  formacao: [{ curso: 'SI', instituicao: 'USP' }],
  habilidades: ['SQL', 'Python'],
}

const vaga: VagaSalva = {
  id: 'v1',
  criadoEm: '2026-11-30T10:00:00Z',
  cargo: 'Engenheiro de Dados',
  empresa: 'Y',
  modelo: null,
  obrigatorios: ['Python', 'dbt'],
  desejaveis: [],
  palavrasChave: ['pipelines'],
  valores: [],
  texto: '',
  link: '',
}

const planas: SugestaoPlanaIA[] = [
  { tipo: 'bullet', experiencia: 0, bullet: 0, depois: 'Pipelines de carga com Python', motivo: 'Palavra-chave "pipelines"', ganho: 4 },
  { tipo: 'bullet', experiencia: 0, bullet: 1, depois: 'Painéis no Tableau para 3 áreas', motivo: 'inventou', ganho: 2 },
]

function servicos(salva: Adaptacao | null = null, fatos: Fato[] = []) {
  const ia: ClienteIA = { chamar: vi.fn().mockResolvedValue({ sugestoes: planas }) }
  const repoVagas = { obter: vi.fn().mockResolvedValue(vaga) } as unknown as RepositorioVagas
  const repoCv: RepositorioCv = {
    carregar: vi.fn().mockResolvedValue({ cv, textoOriginal: '', atualizadoEm: '' }),
    salvar: vi.fn(),
  }
  const repoEvidencias: RepositorioEvidencias = {
    carregar: vi.fn().mockResolvedValue([
      { requisito: 'Python', obrigatorio: true, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Cargas com Python' }] },
      { requisito: 'dbt', obrigatorio: true, status: 'falta', trechos: [] },
    ]),
    salvar: vi.fn(),
  }
  const repoAvaliacoes: RepositorioAvaliacoes = {
    vagasAnalisadas: vi.fn(),
    carregar: vi.fn().mockResolvedValue({ nota: 60, resumo: '', achados: [] }),
    salvar: vi.fn(),
  }
  const repoAdaptacoes: RepositorioAdaptacoes = {
    carregar: vi.fn().mockResolvedValue(salva),
    criar: vi.fn(async (_id, sugestoes) => ({
      idVersao: 'ver1',
      sugestoes: sugestoes.map((s: Sugestao, i: number) => ({ ...s, id: `s${i}` })),
    })),
    atualizar: vi.fn().mockResolvedValue(undefined),
    salvarNotaDepois: vi.fn().mockResolvedValue(undefined),
    salvarConteudo: vi.fn().mockResolvedValue(undefined),
  }
  const repoCandidaturas: RepositorioCandidaturas = {
    registrar: vi.fn(async (idVaga: string, idVersao: string | null) => candidatura(idVaga, idVersao)),
    listar: vi.fn(),
    daVaga: vi.fn().mockResolvedValue(null),
    mudarStatus: vi.fn(),
    marcar: vi.fn(),
  }
  const repoFatos: RepositorioFatos = {
    listar: vi.fn().mockResolvedValue(fatos),
    salvar: vi.fn(),
    excluir: vi.fn(),
  }
  return { ia, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoAdaptacoes, repoCandidaturas, repoFatos }
}

const candidatura = (idVaga: string, idVersao: string | null): Candidatura => ({
  id: 'c1',
  idVaga,
  idVersao,
  cargo: vaga.cargo,
  empresa: vaga.empresa,
  data: '2026-11-30',
  status: 'candidatei',
  nota: null,
})

async function gerar(s: ReturnType<typeof servicos>) {
  render(<Adaptar idVaga="v1" {...s} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Gerar sugestões' }))
  return screen.findAllByRole('article')
}

describe('Tela Adaptar', () => {
  it('gera sugestões com comprovados e faltas, e salva a versão', async () => {
    const s = servicos()
    await gerar(s)
    expect(s.ia.chamar).toHaveBeenCalledWith('sugerir', {
      cv,
      vaga: { cargo: 'Engenheiro de Dados', obrigatorios: ['Python', 'dbt'], desejaveis: [], palavrasChave: ['pipelines'] },
      comprovados: [{ requisito: 'Python', trechos: ['Cargas com Python'] }],
      faltas: ['dbt'],
      fatos: [],
    })
    expect(s.repoAdaptacoes.criar).toHaveBeenCalled()
  })

  it('perguntas da vaga (spec 0015): fatos vão para a IA e o requisito confirmado sai das faltas', async () => {
    const fatos: Fato[] = [
      { id: 'f1', assunto: 'dbt', requisito: 'dbt', pergunta: '', resposta: 'Modelei 20 tabelas com dbt', nivel: 'sim', experiencia: 0 },
    ]
    const s = servicos(null, fatos)
    await gerar(s)
    expect(screen.getByRole('region', { name: 'Perguntas desta vaga' })).toBeInTheDocument()
    expect(s.ia.chamar).toHaveBeenCalledWith(
      'sugerir',
      expect.objectContaining({
        faltas: [],
        fatos: [{ assunto: 'dbt', nivel: 'sim', resposta: 'Modelei 20 tabelas com dbt', experiencia: 0 }],
      }),
    )
  })

  it('sugestão que usa um fato confirmado não fica bloqueada', async () => {
    const fatos: Fato[] = [
      { id: 'f1', assunto: 'Tableau', requisito: '', pergunta: '', resposta: 'Fiz painéis no Tableau', nivel: 'sim', experiencia: 0 },
    ]
    const [, segunda] = await gerar(servicos(null, fatos))
    expect(within(segunda).getByRole('button', { name: 'Aceitar' })).toBeEnabled()
  })

  it('mostra antes e depois de cada sugestão', async () => {
    const [primeira] = await gerar(servicos())
    expect(within(primeira).getByText('Cargas com Python')).toBeInTheDocument()
    expect(within(primeira).getByText('Pipelines de carga com Python')).toBeInTheDocument()
    expect(within(primeira).getByText(/Palavra-chave "pipelines"/)).toBeInTheDocument()
  })

  it('sugestão com fato que não está no CV aparece bloqueada, dizendo o que faltou', async () => {
    const [, segunda] = await gerar(servicos())
    expect(within(segunda).getByText(/Precisa de confirmação/)).toHaveTextContent('Tableau')
    expect(within(segunda).queryByRole('button', { name: 'Aceitar' })).not.toBeInTheDocument()
  })

  it('responder o que é verdade: reescreve, salva e libera o Aceitar', async () => {
    const s = servicos()
    const [, segunda] = await gerar(s)
    vi.mocked(s.ia.chamar).mockResolvedValue({ depois: 'Painéis para 3 áreas, com noções de Tableau' })
    await userEvent.click(within(segunda).getByRole('button', { name: 'Responder e reescrever' }))
    const caixa = screen.getByRole('dialog', { name: 'O que é verdade?' })
    expect(within(caixa).getByRole('button', { name: 'Reescrever' })).toBeDisabled()
    await userEvent.click(within(caixa).getByRole('radio', { name: 'Sei um pouco' }))
    await userEvent.click(within(caixa).getByRole('button', { name: 'Reescrever' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith(
      'reescrever-com-resposta',
      expect.objectContaining({ resposta: expect.stringMatching(/Tableau.*pouco/) }),
    )
    expect(await within(segunda).findByRole('button', { name: 'Aceitar' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(s.repoAdaptacoes.atualizar).toHaveBeenCalledWith(
      'ver1',
      expect.objectContaining({ id: 's1', estado: 'pendente', faltando: [], depois: 'Painéis para 3 áreas, com noções de Tableau' }),
      expect.anything(),
      expect.any(Number),
    )
  })

  it('a caixa "O que é verdade?" tem espaço para contar mais, e isso vai para a IA', async () => {
    const s = servicos()
    const [, segunda] = await gerar(s)
    vi.mocked(s.ia.chamar).mockResolvedValue({ depois: 'Painéis para 3 áreas, com noções de Tableau' })
    await userEvent.click(within(segunda).getByRole('button', { name: 'Responder e reescrever' }))
    const caixa = screen.getByRole('dialog', { name: 'O que é verdade?' })
    await userEvent.click(within(caixa).getByRole('radio', { name: 'Sei um pouco' }))
    await userEvent.type(within(caixa).getByLabelText('Quer contar mais alguma coisa? (opcional)'), 'Fiz um curso de Tableau')
    await userEvent.click(within(caixa).getByRole('button', { name: 'Reescrever' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith(
      'reescrever-com-resposta',
      expect.objectContaining({ resposta: expect.stringContaining('Fiz um curso de Tableau') }),
    )
  })

  it('"Pedir ajuste": manda o pedido para a IA e troca o texto da sugestão', async () => {
    const s = servicos()
    const [primeira] = await gerar(s)
    vi.mocked(s.ia.chamar).mockResolvedValue({ depois: 'Cargas de dados com Python' })
    await userEvent.click(within(primeira).getByRole('button', { name: 'Pedir ajuste' }))
    await userEvent.type(within(primeira).getByLabelText('O que ajustar?'), 'menos formal')
    await userEvent.click(within(primeira).getByRole('button', { name: 'Refazer' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith(
      'reescrever-com-resposta',
      expect.objectContaining({ antes: 'Pipelines de carga com Python', resposta: 'menos formal' }),
    )
    expect(await within(primeira).findByText('Cargas de dados com Python')).toBeInTheDocument()
    expect(s.repoAdaptacoes.atualizar).toHaveBeenLastCalledWith(
      'ver1',
      expect.objectContaining({ id: 's0', estado: 'pendente', depois: 'Cargas de dados com Python' }),
      expect.anything(),
      expect.any(Number),
    )
  })

  it('"Pedir ajuste" que traz fato ou nível novo deixa a sugestão bloqueada', async () => {
    const s = servicos()
    const [primeira] = await gerar(s)
    vi.mocked(s.ia.chamar).mockResolvedValue({ depois: 'Especialista em cargas com Python' })
    await userEvent.click(within(primeira).getByRole('button', { name: 'Pedir ajuste' }))
    await userEvent.type(within(primeira).getByLabelText('O que ajustar?'), 'mais forte')
    await userEvent.click(within(primeira).getByRole('button', { name: 'Refazer' }))
    expect(await within(primeira).findByText(/não achei no seu CV base — Especialista/)).toBeInTheDocument()
  })

  it('se a IA falhar ao reescrever, a caixa fica aberta com o erro', async () => {
    const s = servicos()
    const [, segunda] = await gerar(s)
    vi.mocked(s.ia.chamar).mockRejectedValue(new Error('x'))
    await userEvent.click(within(segunda).getByRole('button', { name: 'Responder e reescrever' }))
    const caixa = screen.getByRole('dialog')
    await userEvent.click(within(caixa).getByRole('radio', { name: 'É verdade' }))
    await userEvent.click(within(caixa).getByRole('button', { name: 'Reescrever' }))
    expect(await within(caixa).findByRole('alert')).toHaveTextContent('Não deu para reescrever')
  })

  it('aceitar atualiza progresso, salva a decisão e muda a prévia', async () => {
    const s = servicos()
    const [primeira] = await gerar(s)
    expect(screen.getByText('Experiência: 0 de 2')).toBeInTheDocument()
    await userEvent.click(within(primeira).getByRole('button', { name: 'Aceitar' }))
    expect(screen.getByText('Experiência: 1 de 2')).toBeInTheDocument()
    expect(s.repoAdaptacoes.atualizar).toHaveBeenCalledWith(
      'ver1',
      expect.objectContaining({ id: 's0', estado: 'aceita' }),
      expect.objectContaining({ experiencias: [expect.objectContaining({ bullets: ['Pipelines de carga com Python', 'Painéis para 3 áreas'] })] }),
      expect.any(Number),
    )
  })

  it('o ganho de cada sugestão é o que ela muda de verdade na nota (não o palpite da IA)', async () => {
    const [primeira, segunda] = await gerar(servicos())
    // A 1ª põe a palavra-chave "pipelines": a nota sobe de fato. A 2ª não muda nada medível.
    const ganho = within(primeira).getByText(/\+\d+ pts/).textContent ?? ''
    expect(ganho).not.toMatch(/\+4 pts/)
    expect(Number(ganho.match(/\+(\d+)/)?.[1])).toBeGreaterThan(0)
    expect(within(segunda).queryByText(/pts/)).not.toBeInTheDocument()
  })

  it('mostra a nota antes; "Calcular nota depois" só ativa com sugestão aceita', async () => {
    const [primeira] = await gerar(servicos())
    const cartao = screen.getByLabelText('Nota da versão adaptada')
    expect(within(cartao).getByText('Antes')).toBeInTheDocument()
    const botao = within(cartao).getByRole('button', { name: 'Calcular nota depois da adaptação' })
    expect(botao).toBeDisabled()
    await userEvent.click(within(primeira).getByRole('button', { name: 'Aceitar' }))
    expect(botao).toBeEnabled()
  })

  it('calcular nota depois: analisa o CV adaptado, mostra antes → depois com o veredito, e salva', async () => {
    const s = servicos()
    const [primeira] = await gerar(s)
    await userEvent.click(within(primeira).getByRole('button', { name: 'Aceitar' }))
    vi.mocked(s.ia.chamar).mockImplementation(async (f: string) =>
      f === 'avaliar'
        ? { nota: 95, resumo: '', achados: [] }
        : { ligacoes: [{ indice: 0, status: 'comprovado', trechos: [{ secao: 'experiencia', trecho: 'Pipelines de carga com Python' }] }] },
    )
    await userEvent.click(screen.getByRole('button', { name: 'Calcular nota depois da adaptação' }))
    expect(s.ia.chamar).toHaveBeenCalledWith(
      'avaliar',
      expect.objectContaining({
        cv: expect.objectContaining({
          experiencias: [expect.objectContaining({ bullets: ['Pipelines de carga com Python', 'Painéis para 3 áreas'] })],
        }),
      }),
    )
    const depois = await screen.findByLabelText('Nota depois')
    const nota = Number(depois.textContent?.match(/\d+/)?.[0])
    expect(nota).toBeGreaterThan(Number(screen.getByLabelText('Nota antes').textContent?.match(/\d+/)?.[0]))
    expect(s.repoAdaptacoes.salvarNotaDepois).toHaveBeenCalledWith('ver1', nota)
    expect(screen.getByLabelText('Vale a pena se candidatar?')).toHaveTextContent(/Candidate-se já|Vale a pena/)
    // A análise do CV base continua a mesma (não é sobrescrita).
    expect(s.repoAvaliacoes.salvar).not.toHaveBeenCalled()
  })

  it('mudar uma sugestão depois de calcular apaga a nota depois (precisa recalcular)', async () => {
    const s = servicos()
    const [primeira, segunda] = await gerar(s)
    await userEvent.click(within(primeira).getByRole('button', { name: 'Aceitar' }))
    vi.mocked(s.ia.chamar).mockImplementation(async (f: string) =>
      f === 'avaliar' ? { nota: 90, resumo: '', achados: [] } : { ligacoes: [] },
    )
    await userEvent.click(screen.getByRole('button', { name: 'Calcular nota depois da adaptação' }))
    await screen.findByLabelText('Nota depois')
    await userEvent.click(within(segunda).getByRole('button', { name: 'Recusar' }))
    expect(screen.queryByLabelText('Nota depois')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recalcular nota depois da adaptação' })).toBeEnabled()
  })

  it('nota depois já salva aparece ao abrir, com o veredito', async () => {
    const salva: Adaptacao = {
      idVersao: 'ver1',
      notaDepois: 78,
      sugestoes: [
        { id: 's0', alvo: { tipo: 'resumo' }, secao: 'resumo', antes: cv.resumo, depois: 'Engenheira de dados com Python.', motivo: '', ganho: 0, estado: 'aceita', faltando: [] },
      ],
    }
    render(<Adaptar idVaga="v1" {...servicos(salva)} />)
    expect(await screen.findByLabelText('Nota depois')).toHaveTextContent('78')
    expect(screen.getByLabelText('Vale a pena se candidatar?')).toHaveTextContent('Vale a pena se candidatar')
  })

  it('editar grava o texto da pessoa', async () => {
    const s = servicos()
    const [primeira] = await gerar(s)
    await userEvent.click(within(primeira).getByRole('button', { name: 'Editar' }))
    const caixa = within(primeira).getByLabelText('Seu texto')
    await userEvent.clear(caixa)
    await userEvent.type(caixa, 'Pipelines em Python')
    await userEvent.click(within(primeira).getByRole('button', { name: 'Salvar edição' }))
    expect(s.repoAdaptacoes.atualizar).toHaveBeenCalledWith(
      'ver1',
      expect.objectContaining({ estado: 'editada', editado: 'Pipelines em Python' }),
      expect.anything(),
      expect.any(Number),
    )
  })

  it('recusar conta como resolvida', async () => {
    const [primeira] = await gerar(servicos())
    await userEvent.click(within(primeira).getByRole('button', { name: 'Recusar' }))
    expect(screen.getByText('Experiência: 1 de 2')).toBeInTheDocument()
  })

  it('adaptação salva aparece direto ao abrir', async () => {
    const salva: Adaptacao = {
      idVersao: 'ver1',
      sugestoes: [
        {
          id: 's0',
          alvo: { tipo: 'resumo' },
          secao: 'resumo',
          antes: cv.resumo,
          depois: 'Engenheira de dados com Python.',
          motivo: 'Título da vaga',
          ganho: 3,
          estado: 'aceita',
          faltando: [],
        },
      ],
    }
    render(<Adaptar idVaga="v1" {...servicos(salva)} />)
    expect(await screen.findByText('Resumo: 1 de 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gerar sugestões de novo' })).toBeInTheDocument()
  })

  it('sem análise da vaga, pede para analisar antes', async () => {
    const s = servicos()
    vi.mocked(s.repoEvidencias.carregar).mockResolvedValue([])
    vi.mocked(s.repoAvaliacoes.carregar).mockResolvedValue(null)
    render(<Adaptar idVaga="v1" {...s} />)
    expect(await screen.findByText(/Analise a vaga primeiro/)).toBeInTheDocument()
  })

  it('registra a candidatura em 1 toque, com a versão adaptada', async () => {
    const s = servicos()
    await gerar(s)
    await userEvent.click(screen.getByRole('button', { name: 'Registrar candidatura' }))
    expect(s.repoCandidaturas.registrar).toHaveBeenCalledWith('v1', 'ver1')
    expect(await screen.findByText(/Candidatura registrada em 30\/11\/2026/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar candidatura' })).not.toBeInTheDocument()
  })

  it('sem versão adaptada, registra com o CV base', async () => {
    const s = servicos()
    render(<Adaptar idVaga="v1" {...s} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar candidatura' }))
    expect(s.repoCandidaturas.registrar).toHaveBeenCalledWith('v1', null)
  })

  it('vaga em "Para candidatar" ainda mostra o botão de registrar', async () => {
    const s = servicos()
    vi.mocked(s.repoCandidaturas.daVaga).mockResolvedValue({ ...candidatura('v1', null), status: 'salva' })
    render(<Adaptar idVaga="v1" {...s} />)
    expect(await screen.findByRole('button', { name: 'Registrar candidatura' })).toBeInTheDocument()
  })

  it('se já registrou, mostra o status em vez do botão', async () => {
    const s = servicos()
    vi.mocked(s.repoCandidaturas.daVaga).mockResolvedValue({ ...candidatura('v1', 'ver1'), status: 'entrevista' })
    render(<Adaptar idVaga="v1" {...s} />)
    expect(await screen.findByText(/Candidatura registrada em 30\/11\/2026 · Entrevista/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar candidatura' })).not.toBeInTheDocument()
  })

  it('baixa o PDF com o CV adaptado (só as mudanças aceitas)', async () => {
    const s = servicos()
    const exportarPdf = vi.fn().mockResolvedValue(undefined)
    render(<Adaptar idVaga="v1" {...s} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Gerar sugestões' }))
    const [primeira] = await screen.findAllByRole('article')
    await userEvent.click(within(primeira).getByRole('button', { name: 'Aceitar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))
    expect(exportarPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        experiencias: [expect.objectContaining({ bullets: ['Pipelines de carga com Python', 'Painéis para 3 áreas'] })],
      }),
      'CV - Ana - Y.pdf',
    )
  })

  it('sem adaptação, o PDF sai com o CV base', async () => {
    const exportarPdf = vi.fn().mockResolvedValue(undefined)
    render(<Adaptar idVaga="v1" {...servicos()} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Baixar PDF' }))
    expect(exportarPdf).toHaveBeenCalledWith(cv, 'CV - Ana - Y.pdf')
  })

  it('se o PDF falhar, avisa', async () => {
    const exportarPdf = vi.fn().mockRejectedValue(new Error('x'))
    render(<Adaptar idVaga="v1" {...servicos()} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Baixar PDF' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/PDF/)
  })
})

describe('Autoria honesta e projetos por vaga (spec 0019)', () => {
  const comEquipe: Cv = {
    ...cv,
    experiencias: [{ ...cv.experiencias[0], bullets: ['Ajudei a estruturar a área de Analytics Engineering'] }],
    projetos: [
      { nome: 'Projeto A', bullets: ['Usei Python'] },
      { nome: 'Projeto B', bullets: ['Usei Java'] },
    ],
  }

  it('"ajudei a estruturar" → "estruturei" fica bloqueada; "Foi em equipe" manda reescrever', async () => {
    const s = servicos()
    vi.mocked(s.repoCv.carregar).mockResolvedValue({ cv: comEquipe, textoOriginal: '', atualizadoEm: '' })
    const plana = { tipo: 'bullet' as const, experiencia: 0, bullet: 0, depois: 'Estruturei a área de Analytics Engineering', motivo: '', ganho: 1 }
    vi.mocked(s.ia.chamar).mockResolvedValueOnce({ sugestoes: [plana] })
    const [cartao] = await gerar(s)
    expect(within(cartao).queryByRole('button', { name: 'Aceitar' })).not.toBeInTheDocument()
    vi.mocked(s.ia.chamar).mockResolvedValueOnce({ depois: 'Colaborei na estruturação da área de Analytics Engineering' })
    await userEvent.click(within(cartao).getByRole('button', { name: 'Responder e reescrever' }))
    const caixa = screen.getByRole('dialog')
    await userEvent.click(within(caixa).getByRole('radio', { name: 'Foi em equipe' }))
    await userEvent.click(within(caixa).getByRole('button', { name: 'Reescrever' }))
    expect(s.ia.chamar).toHaveBeenLastCalledWith(
      'reescrever-com-resposta',
      expect.objectContaining({ resposta: 'fiz em equipe, não sozinha', problema: expect.stringContaining('nunca que fez sozinha') }),
    )
    expect(await screen.findByRole('button', { name: 'Aceitar' })).toBeEnabled()
  })

  it('projeto desmarcado sai do PDF desta vaga e fica salvo; o CV base não muda', async () => {
    const s = servicos({ idVersao: 'ver1', sugestoes: [] })
    vi.mocked(s.repoCv.carregar).mockResolvedValue({ cv: comEquipe, textoOriginal: '', atualizadoEm: '' })
    const exportarPdf = vi.fn().mockResolvedValue(undefined)
    render(<Adaptar idVaga="v1" {...s} exportarPdf={exportarPdf} />)
    await userEvent.click(await screen.findByRole('checkbox', { name: /Projeto B/ }))
    expect(s.repoAdaptacoes.salvarConteudo).toHaveBeenCalledWith('ver1', expect.objectContaining({ projetosOcultos: ['Projeto B'] }), expect.any(Number))
    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))
    expect(exportarPdf.mock.calls[0][0].projetos).toEqual([comEquipe.projetos![0]])
    expect(s.repoCv.salvar).not.toHaveBeenCalled()
  })

  it('reabre com a escolha salva', async () => {
    const s = servicos({ idVersao: 'ver1', sugestoes: [], projetosOcultos: ['Projeto A'] })
    vi.mocked(s.repoCv.carregar).mockResolvedValue({ cv: comEquipe, textoOriginal: '', atualizadoEm: '' })
    render(<Adaptar idVaga="v1" {...s} />)
    expect(await screen.findByRole('checkbox', { name: /Projeto A/ })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Projeto B/ })).toBeChecked()
  })
})

describe('resumo fraco (spec 0020)', () => {
  const fraco = 'Profissional em transição para dados, com Python.'
  const forte =
    'Analista de dados com experiência em Python na construção e na sustentação de cargas usadas por áreas de negócio. ' +
    'Desenvolveu painéis para 3 áreas e cuidou das rotinas de carga que alimentam esses painéis, com atenção à qualidade ' +
    'dos dados entregues e ao uso no dia a dia.'
  const comResumo = (refeito: () => Promise<unknown>) => {
    const s = servicos()
    vi.mocked(s.ia.chamar).mockImplementation(((acao: string) =>
      acao === 'sugerir'
        ? Promise.resolve({ sugestoes: [{ tipo: 'resumo', experiencia: -1, bullet: -1, depois: fraco, motivo: '', ganho: 1 }] })
        : refeito()) as ClienteIA['chamar'])
    return s
  }

  it('é refeito sozinho antes de aparecer', async () => {
    const [cartao] = await gerar(comResumo(() => Promise.resolve({ depois: forte })))
    expect(within(cartao).getByText(forte)).toBeInTheDocument()
    expect(within(cartao).queryByText(/diminui você/)).not.toBeInTheDocument()
  })

  it('se a IA falhar, mostra o primeiro com o aviso', async () => {
    const [cartao] = await gerar(comResumo(() => Promise.reject(new Error('x'))))
    expect(within(cartao).getByText(fraco)).toBeInTheDocument()
    expect(within(cartao).getByText(/diminui você/)).toBeInTheDocument()
  })
})
