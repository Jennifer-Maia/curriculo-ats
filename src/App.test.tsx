import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Autenticacao, Usuario } from './auth/autenticacao'
import type { Servicos } from './servicos'
import type { VagaResumo } from './dados/vagas'
import type { VagaSugerida } from './dados/sugestoes'
import { PREFERENCIAS_VAZIAS } from './dominio/preferencias'

const usuaria: Usuario = { id: 'u-1', email: 'pessoa@exemplo.com', nome: 'Pessoa Teste' }

function montar(inicial: Usuario | null, opcoes: { auth?: Partial<Autenticacao>; vagas?: VagaResumo[]; sugeridas?: VagaSugerida[] } = {}) {
  let ouvinte: ((u: Usuario | null) => void) | undefined
  const auth: Autenticacao = {
    sessaoAtual: vi.fn().mockResolvedValue(inicial),
    aoMudar: vi.fn((cb) => {
      ouvinte = cb
      return () => {}
    }),
    entrarComGoogle: vi.fn().mockResolvedValue(undefined),
    sair: vi.fn().mockResolvedValue(undefined),
    ...opcoes.auth,
  }
  const servicos: Servicos = {
    auth,
    ia: { chamar: vi.fn() },
    buscarVaga: { buscar: vi.fn() },
    cvBase: { carregar: vi.fn().mockResolvedValue(null), salvar: vi.fn() },
    vagas: {
      criar: vi.fn(),
      listar: vi.fn().mockResolvedValue(opcoes.vagas ?? []),
      excluir: vi.fn(),
      obter: vi.fn().mockResolvedValue(null),
    },
    evidencias: { carregar: vi.fn().mockResolvedValue([]), salvar: vi.fn() },
    avaliacoes: { carregar: vi.fn().mockResolvedValue(null), salvar: vi.fn(), vagasAnalisadas: vi.fn().mockResolvedValue([]) },
    adaptacoes: { carregar: vi.fn().mockResolvedValue(null), criar: vi.fn(), atualizar: vi.fn(), salvarNotaDepois: vi.fn() , salvarConteudo: vi.fn()},
    melhorias: { carregar: vi.fn().mockResolvedValue(null), criar: vi.fn(), atualizar: vi.fn() },
    sugestoes: { listar: vi.fn().mockResolvedValue(opcoes.sugeridas ?? []), decidir: vi.fn(), buscarAgora: vi.fn() },
    fatos: { listar: vi.fn().mockResolvedValue([]), salvar: vi.fn(), excluir: vi.fn() },
    preferencias: { carregar: vi.fn().mockResolvedValue(PREFERENCIAS_VAZIAS), salvar: vi.fn() },
    candidaturas: { registrar: vi.fn(), listar: vi.fn().mockResolvedValue([]), daVaga: vi.fn().mockResolvedValue(null), mudarStatus: vi.fn(), marcar: vi.fn() },
  }
  render(<App servicos={servicos} />)
  return { servicos, emitir: (u: Usuario | null) => ouvinte?.(u) }
}

describe('App', () => {
  it('Vagas sugeridas: "Trazer para analisar" abre a Nova vaga com o texto da sugestão', async () => {
    const sugerida: VagaSugerida = {
      id: '957028',
      cargo: 'Engenheiro de Dados Pleno',
      empresa: 'Empresa X',
      local: 'Pelotas/RS',
      contrato: 'CLT',
      senioridade: 'Pleno',
      link: 'https://x.vagas.solides.com.br/vaga/957028',
      descricao: 'Experiência com Databricks e SQL.',
      publicadaEm: '2026-11-22',
      fonte: 'solides',
      salario: '',
    }
    montar(usuaria, { sugeridas: [sugerida] })
    await userEvent.click(await screen.findByRole('button', { name: 'Vagas sugeridas' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Trazer para analisar' }))
    expect(await screen.findByLabelText('Texto da vaga')).toHaveValue(
      'Engenheiro de Dados Pleno\nEmpresa X\nPelotas/RS · CLT\n\nExperiência com Databricks e SQL.',
    )
    expect(screen.getByLabelText('Link da vaga (opcional)')).toHaveValue('https://x.vagas.solides.com.br/vaga/957028')
  })

  it('sem login, mostra a tela Entrar com o botão do Google', async () => {
    montar(null)
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nova vaga' })).not.toBeInTheDocument()
  })

  it('clicar em Entrar com Google chama o login', async () => {
    const { servicos } = montar(null)
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar com Google' }))
    expect(servicos.auth.entrarComGoogle).toHaveBeenCalled()
  })

  it('se o login falhar, mostra um aviso', async () => {
    montar(null, { auth: { entrarComGoogle: vi.fn().mockRejectedValue(new Error('falhou')) } })
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar com Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para entrar')
  })

  it('com login, mostra o Início com nome do app, saudação, Nova vaga e estado vazio', async () => {
    montar(usuaria)
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
    expect(screen.getByText('Currículo ATS')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Olá, Pessoa.' })).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma vaga salva ainda.')).toBeInTheDocument()
  })

  it('Sair chama o logout e volta para Entrar', async () => {
    const { servicos, emitir } = montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }))
    expect(servicos.auth.sair).toHaveBeenCalled()
    emitir(null)
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
  })

  it('ao voltar do Google, a mudança de sessão leva para o Início', async () => {
    const { emitir } = montar(null)
    await screen.findByRole('button', { name: 'Entrar com Google' })
    emitir(usuaria)
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })

  it('do Início, abre Meu CV base e volta', async () => {
    montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Meu CV base' }))
    expect(await screen.findByRole('heading', { name: 'Meu CV base' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })

  it('o gesto de voltar do celular volta para a tela anterior em vez de fechar o app', async () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Preferências' }))
    expect(await screen.findByRole('heading', { name: 'Preferências' })).toBeInTheDocument()
    expect(pushState).toHaveBeenCalled()
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    })
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
    pushState.mockRestore()
  })

  it('do Início, abre Nova vaga e volta', async () => {
    montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Nova vaga' }))
    expect(await screen.findByLabelText('Texto da vaga')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Meu CV base' })).toBeInTheDocument()
  })

  it('lista as vagas salvas e abre a vaga escolhida', async () => {
    const { servicos } = montar(usuaria, {
      vagas: [{ id: 'v1', cargo: 'Analista de Dados', empresa: 'Empresa Y', criadoEm: '2026-11-30T10:00:00Z' }],
    })
    await userEvent.click(await screen.findByRole('button', { name: /Analista de Dados/ }))
    expect(servicos.vagas.obter).toHaveBeenCalledWith('v1')
  })

  it('do Início, abre Minhas candidaturas e volta', async () => {
    const { servicos } = montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Ver todas' }))
    expect(await screen.findByRole('heading', { name: 'Candidaturas' })).toBeInTheDocument()
    expect(servicos.candidaturas.listar).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })

  it('do Início, abre Preferências e volta', async () => {
    montar(usuaria)
    await userEvent.click(await screen.findByRole('button', { name: 'Preferências' }))
    expect(await screen.findByRole('heading', { name: 'Preferências' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Nova vaga' })).toBeInTheDocument()
  })

  it('vaga compartilhada pelo Android abre a Nova vaga preenchida', async () => {
    const descricao = 'Engenheira de Dados. Requisitos: Python, SQL e Spark. '.repeat(6).trim()
    window.history.replaceState(null, '', '/?text=' + encodeURIComponent(descricao) + '&url=' + encodeURIComponent('https://ex.com/v/1'))
    montar(usuaria)
    expect(await screen.findByLabelText('Texto da vaga')).toHaveValue(descricao)
    expect(screen.getByLabelText('Link da vaga (opcional)')).toHaveValue('https://ex.com/v/1')
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(sessionStorage.length).toBe(0)
  })

  it('de Meu CV base, abre Melhorar CV e volta para o CV base', async () => {
    const { servicos } = montar(usuaria)
    vi.mocked(servicos.cvBase.carregar).mockResolvedValue({
      cv: {
        contato: { nome: 'Ana', email: 'a@b.c', telefone: '1', local: 'SP' },
        resumo: 'Analista.',
        experiencias: [],
        formacao: [],
        habilidades: [],
      },
      textoOriginal: '',
      atualizadoEm: '',
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Meu CV base' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Melhorar meu CV' }))
    expect(await screen.findByRole('heading', { name: 'Melhorar CV base' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('heading', { name: 'Meu CV base' })).toBeInTheDocument()
  })
})
