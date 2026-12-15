import { useEffect, useState } from 'react'
import type { Usuario } from '../auth/autenticacao'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioVagas } from '../dados/vagas'
import { foiEnviada, type Grupo } from '../dominio/organizar'
import MinhasVagas from './MinhasVagas'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import { dataBR, ROTULO_STATUS, type Candidatura } from '../dominio/candidaturas'

type Props = {
  usuario: Usuario
  repoVagas: RepositorioVagas
  repoCandidaturas: RepositorioCandidaturas
  repoAvaliacoes: RepositorioAvaliacoes
  /** Aba aberta em Minhas vagas (null = a primeira com vagas). */
  aba: Grupo | null
  aoMudarAba: (g: Grupo) => void
  aoSair: () => void
  aoAbrirCvBase: () => void
  aoAbrirCandidaturas: () => void
  aoAbrirPreferencias: () => void
  aoNovaVaga: () => void
  aoAbrirSugeridas: () => void
  aoAbrirVaga: (id: string) => void
}

const RECENTES = 5

/** "Ana" de "Ana Souza"; sem nome, a parte antes do @ do e-mail. */
function primeiroNome(u: Usuario): string {
  const nome = u.nome?.trim().split(/\s+/)[0]
  return nome || u.email?.split('@')[0] || 'você'
}

export default function Inicio(props: Props) {
  const { usuario, repoVagas, repoCandidaturas, repoAvaliacoes, aba, aoMudarAba, aoSair, aoAbrirCvBase, aoAbrirCandidaturas, aoAbrirPreferencias, aoNovaVaga, aoAbrirSugeridas, aoAbrirVaga } = props
  const [candidaturas, setCandidaturas] = useState<Candidatura[] | null>(null)
  const [erroCand, setErroCand] = useState(false)

  useEffect(() => {
    let ativo = true
    repoCandidaturas
      .listar()
      .then((c) => ativo && setCandidaturas(c.filter((x) => foiEnviada(x.status)).slice(0, RECENTES)))
      .catch(() => ativo && setErroCand(true))
    return () => {
      ativo = false
    }
  }, [repoCandidaturas])

  return (
    <main className="pagina pagina-inicio">
      <div className="painel-boas-vindas">
        <div className="topo-linha">
          <span className="rotulo-nota">Seu painel</span>
          <button type="button" className="botao-secundario" onClick={aoSair}>
            Sair
          </button>
        </div>
        <h1>Olá, {primeiroNome(usuario)}.</h1>
        <p>Cole uma vaga, veja sua nota ATS e adapte o currículo, sem inventar nada.</p>
        <button type="button" className="botao-principal" onClick={aoNovaVaga}>
          Nova vaga
        </button>
      </div>

      <div className="atalhos">
        {[
          { rotulo: 'Vagas sugeridas', dica: 'Vagas novas que combinam com você', icone: '✦', ao: aoAbrirSugeridas },
          { rotulo: 'Meu CV base', dica: 'Seu currículo de partida', icone: '▤', ao: aoAbrirCvBase },
          { rotulo: 'Preferências', dica: 'Modelo, local e salário', icone: '⚙', ao: aoAbrirPreferencias },
        ].map((a) => (
          <button key={a.rotulo} type="button" className="atalho" aria-label={a.rotulo} onClick={a.ao}>
            <span className="atalho-icone" aria-hidden="true">
              {a.icone}
            </span>
            <strong>{a.rotulo}</strong>
            <small>{a.dica}</small>
          </button>
        ))}
      </div>

      <section className="bloco-candidaturas" aria-labelledby="titulo-candidaturas">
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

      <MinhasVagas
        repoVagas={repoVagas}
        repoCandidaturas={repoCandidaturas}
        repoAvaliacoes={repoAvaliacoes}
        aba={aba}
        aoMudarAba={aoMudarAba}
        aoAbrirVaga={aoAbrirVaga}
      />
    </main>
  )
}
