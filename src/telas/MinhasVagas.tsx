import { useEffect, useState } from 'react'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import type { RepositorioVagas, VagaResumo } from '../dados/vagas'
import type { Candidatura } from '../dominio/candidaturas'
import { GRUPOS, organizarVagas, ROTULO_GRUPO, type Grupo } from '../dominio/organizar'

type Props = {
  repoVagas: RepositorioVagas
  repoCandidaturas: RepositorioCandidaturas
  repoAvaliacoes: RepositorioAvaliacoes
  aba: Grupo | null
  aoMudarAba: (g: Grupo) => void
  aoAbrirVaga: (id: string) => void
}

type Dados = { vagas: VagaResumo[]; candidaturas: Candidatura[]; analisadas: Set<string> }

const VAZIO: Record<Grupo, string> = {
  analisar: 'Nenhuma vaga esperando análise.',
  decidir: 'Nenhuma vaga analisada esperando sua decisão.',
  candidatar: 'Nenhuma vaga na fila. Abra uma vaga e toque em "Quero me candidatar".',
  candidatei: 'Você ainda não registrou candidaturas.',
  descartadas: 'Nenhuma vaga descartada.',
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

/** Minhas vagas em abas (spec 0006). */
export default function MinhasVagas({ repoVagas, repoCandidaturas, repoAvaliacoes, aba, aoMudarAba, aoAbrirVaga }: Props) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupada, setOcupada] = useState<string | null>(null)
  /** Vaga esperando confirmação para excluir. */
  const [confirmar, setConfirmar] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([repoVagas.listar(), repoCandidaturas.listar(), repoAvaliacoes.vagasAnalisadas()])
      .then(([vagas, candidaturas, ids]) => ativo && setDados({ vagas, candidaturas, analisadas: new Set(ids) }))
      .catch(() => ativo && setErro('Não deu para carregar suas vagas.'))
    return () => {
      ativo = false
    }
  }, [repoVagas, repoCandidaturas, repoAvaliacoes])

  async function fazer(id: string, acao: () => Promise<(d: Dados) => Dados>, falha: string) {
    setErro(null)
    setOcupada(id)
    try {
      const mudanca = await acao()
      setDados((d) => d && mudanca(d))
    } catch {
      setErro(falha)
    } finally {
      setOcupada(null)
    }
  }

  const marcar = (id: string, status: 'salva' | 'desisti') =>
    fazer(
      id,
      async () => {
        const c = await repoCandidaturas.marcar(id, status)
        return (d) => ({ ...d, candidaturas: [c, ...d.candidaturas.filter((x) => x.idVaga !== id)] })
      },
      'Não deu para mover a vaga. Tente de novo.',
    )

  const excluir = (id: string) =>
    fazer(
      id,
      async () => {
        await repoVagas.excluir(id)
        setConfirmar(null)
        return (d) => ({ ...d, vagas: d.vagas.filter((v) => v.id !== id) })
      },
      'Não deu para excluir a vaga. Tente de novo.',
    )

  const grupos = dados && organizarVagas(dados.vagas, dados.candidaturas, dados.analisadas)
  const atual = aba ?? (grupos && GRUPOS.find((g) => grupos[g].length > 0)) ?? 'analisar'

  return (
    <section className="bloco-vagas" aria-labelledby="titulo-vagas">
      <h2 id="titulo-vagas">Minhas vagas</h2>
      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
      {!erro && !grupos && <p aria-busy="true">Carregando…</p>}
      {grupos && dados.vagas.length === 0 && <p className="vazio">Nenhuma vaga salva ainda.</p>}
      {grupos && dados.vagas.length > 0 && (
        <>
          <nav className="filtros" aria-label="Organizar vagas">
            {GRUPOS.map((g) => (
              <button
                key={g}
                type="button"
                className={g === atual ? 'filtro ativo' : 'filtro'}
                aria-pressed={g === atual}
                onClick={() => {
                  setConfirmar(null)
                  aoMudarAba(g)
                }}
              >
                {ROTULO_GRUPO[g]} ({grupos[g].length})
              </button>
            ))}
          </nav>
          {grupos[atual].length === 0 && <p className="vazio">{VAZIO[atual]}</p>}
          <ul className="lista-vagas">
            {grupos[atual].map((v) => (
              <li key={v.id}>
                <button type="button" className="item-vaga" onClick={() => aoAbrirVaga(v.id)}>
                  <strong>{v.cargo || 'Vaga sem título'}</strong>
                  <span>
                    {v.empresa} · {data(v.criadoEm)}
                  </span>
                </button>
                {confirmar === v.id ? (
                  <div role="alert">
                    <p>Excluir de vez? Apaga também a análise, o CV adaptado e a candidatura desta vaga.</p>
                    <div className="acoes-sugestao">
                      <button type="button" className="botao-secundario" disabled={ocupada !== null} onClick={() => excluir(v.id)}>
                        Sim, excluir
                      </button>
                      <button type="button" className="botao-secundario" onClick={() => setConfirmar(null)}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  atual !== 'candidatei' && (
                    <div className="acoes-sugestao">
                      {atual === 'decidir' && (
                        <button type="button" className="botao-secundario" disabled={ocupada !== null} onClick={() => marcar(v.id, 'salva')}>
                          Quero me candidatar
                        </button>
                      )}
                      {atual === 'descartadas' ? (
                        <>
                          <button type="button" className="botao-secundario" disabled={ocupada !== null} onClick={() => marcar(v.id, 'salva')}>
                            Recuperar
                          </button>
                          <button type="button" className="botao-secundario" disabled={ocupada !== null} onClick={() => setConfirmar(v.id)}>
                            Excluir de vez
                          </button>
                        </>
                      ) : (
                        <button type="button" className="botao-secundario" disabled={ocupada !== null} onClick={() => marcar(v.id, 'desisti')}>
                          Não dá match
                        </button>
                      )}
                    </div>
                  )
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
