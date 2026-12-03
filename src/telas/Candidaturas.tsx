import { useEffect, useState } from 'react'
import { foiEnviada } from '../dominio/organizar'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import {
  contarPorStatus,
  dataBR,
  filtrarPorStatus,
  ROTULO_STATUS,
  STATUS_CANDIDATURA,
  type Candidatura,
  type FiltroStatus,
  type StatusCandidatura,
} from '../dominio/candidaturas'

type Props = {
  repo: RepositorioCandidaturas
  aoVoltar?: () => void
  aoAbrirVaga?: (id: string) => void
}

export default function Candidaturas({ repo, aoVoltar, aoAbrirVaga }: Props) {
  const [lista, setLista] = useState<Candidatura[] | null>(null)
  const [filtro, setFiltro] = useState<FiltroStatus>('todas')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    repo
      .listar()
      .then((l) => ativo && setLista(l.filter((c) => foiEnviada(c.status))))
      .catch(() => ativo && setErro('Não deu para carregar suas candidaturas. Confira a conexão.'))
    return () => {
      ativo = false
    }
  }, [repo])

  async function mudar(c: Candidatura, status: StatusCandidatura) {
    const anterior = c.status
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, status } : x)) ?? null)
    try {
      await repo.mudarStatus(c.id, status)
    } catch {
      setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, status: anterior } : x)) ?? null)
      setErro('Não deu para salvar o status. Tente de novo.')
    }
  }

  const visiveis = lista ? filtrarPorStatus(lista, filtro) : []

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>Candidaturas</h1>
          {aoVoltar && (
            <button type="button" className="botao-secundario" onClick={aoVoltar}>
              Voltar
            </button>
          )}
        </div>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
      {!erro && lista === null && <p aria-busy="true">Carregando…</p>}
      {lista?.length === 0 && (
        <p className="vazio">Nenhuma candidatura ainda. Na tela Adaptar de uma vaga, toque em "Registrar candidatura".</p>
      )}

      {lista && lista.length > 0 && (
        <>
          <nav className="filtros" aria-label="Filtrar por status">
            <button
              type="button"
              className={filtro === 'todas' ? 'filtro ativo' : 'filtro'}
              aria-pressed={filtro === 'todas'}
              onClick={() => setFiltro('todas')}
            >
              Todas ({lista.length})
            </button>
            {contarPorStatus(lista).map(({ status, total }) => (
              <button
                key={status}
                type="button"
                className={filtro === status ? 'filtro ativo' : 'filtro'}
                aria-pressed={filtro === status}
                onClick={() => setFiltro(status)}
              >
                {ROTULO_STATUS[status]} ({total})
              </button>
            ))}
          </nav>

          <ul className="lista-vagas">
            {visiveis.map((c) => (
              <li key={c.id} className="candidatura">
                <button type="button" className="item-vaga" onClick={() => aoAbrirVaga?.(c.idVaga)}>
                  <strong>{c.cargo || 'Vaga sem título'}</strong>
                  <span>
                    {c.empresa} · {dataBR(c.data)}
                    {c.nota !== null && ` · Nota ${c.nota}`}
                  </span>
                </button>
                <label className="status-candidatura">
                  Status
                  <select value={c.status} onChange={(e) => void mudar(c, e.target.value as StatusCandidatura)}>
                    {STATUS_CANDIDATURA.map((s) => (
                      <option key={s} value={s}>
                        {ROTULO_STATUS[s]}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
