import { useEffect, useState } from 'react'
import type { Usuario } from '../auth/autenticacao'
import type { RepositorioVagas, VagaResumo } from '../dados/vagas'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import { dataBR, ROTULO_STATUS, type Candidatura } from '../dominio/candidaturas'

type Props = {
  usuario: Usuario
  repoVagas: RepositorioVagas
  repoCandidaturas: RepositorioCandidaturas
  aoSair: () => void
  aoAbrirCvBase: () => void
  aoAbrirCandidaturas: () => void
  aoAbrirPreferencias: () => void
  aoNovaVaga: () => void
  aoAbrirVaga: (id: string) => void
}

const RECENTES = 5

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

export default function Inicio(props: Props) {
  const { usuario, repoVagas, repoCandidaturas, aoSair, aoAbrirCvBase, aoAbrirCandidaturas, aoAbrirPreferencias, aoNovaVaga, aoAbrirVaga } = props
  const [vagas, setVagas] = useState<VagaResumo[] | null>(null)
  const [erro, setErro] = useState(false)
  const [candidaturas, setCandidaturas] = useState<Candidatura[] | null>(null)
  const [erroCand, setErroCand] = useState(false)

  useEffect(() => {
    let ativo = true
    repoCandidaturas
      .listar()
      .then((c) => ativo && setCandidaturas(c.slice(0, RECENTES)))
      .catch(() => ativo && setErroCand(true))
    return () => {
      ativo = false
    }
  }, [repoCandidaturas])

  useEffect(() => {
    let ativo = true
    repoVagas
      .listar()
      .then((v) => ativo && setVagas(v))
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [repoVagas])

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>Currículo ATS</h1>
          <button type="button" className="botao-secundario" onClick={aoSair}>
            Sair
          </button>
        </div>
        <p className="subtitulo">Olá, {usuario.nome ?? usuario.email ?? 'você'}.</p>
      </header>

      <button type="button" className="botao-principal" onClick={aoNovaVaga}>
        Nova vaga
      </button>

      <button type="button" className="botao-secundario botao-largo" onClick={aoAbrirCvBase}>
        Meu CV base
      </button>

      <button type="button" className="botao-secundario botao-largo" onClick={aoAbrirPreferencias}>
        Preferências
      </button>

      <section aria-labelledby="titulo-candidaturas">
        <div className="topo-linha">
          <h2 id="titulo-candidaturas">Candidaturas recentes</h2>
          <button type="button" className="botao-secundario" onClick={aoAbrirCandidaturas}>
            Ver todas
          </button>
        </div>
        {erroCand && <p className="erro">Não deu para carregar suas candidaturas.</p>}
        {!erroCand && candidaturas === null && <p aria-busy="true">Carregando…</p>}
        {candidaturas?.length === 0 && (
          <p className="vazio">Nenhuma candidatura ainda. Abra uma vaga, adapte o CV e toque em "Registrar candidatura".</p>
        )}
        {candidaturas && candidaturas.length > 0 && (
          <ul className="lista-vagas">
            {candidaturas.map((c) => (
              <li key={c.id}>
                <button type="button" className="item-vaga" onClick={() => aoAbrirVaga(c.idVaga)}>
                  <strong>{c.cargo || 'Vaga sem título'}</strong>
                  <span>
                    {c.empresa} · {dataBR(c.data)} · <span className="selo selo-status">{ROTULO_STATUS[c.status]}</span>
                    {c.nota !== null && ` · Nota ${c.nota}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-vagas">
        <h2 id="titulo-vagas">Minhas vagas</h2>
        {erro && <p className="erro">Não deu para carregar suas vagas.</p>}
        {!erro && vagas === null && <p aria-busy="true">Carregando…</p>}
        {vagas?.length === 0 && <p className="vazio">Nenhuma vaga salva ainda.</p>}
        {vagas && vagas.length > 0 && (
          <ul className="lista-vagas">
            {vagas.map((v) => (
              <li key={v.id}>
                <button type="button" className="item-vaga" onClick={() => aoAbrirVaga(v.id)}>
                  <strong>{v.cargo || 'Vaga sem título'}</strong>
                  <span>
                    {v.empresa} · {data(v.criadoEm)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
