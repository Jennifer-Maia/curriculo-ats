import { useEffect, useState } from 'react'
import type { Usuario } from '../auth/autenticacao'
import type { RepositorioVagas, VagaResumo } from '../dados/vagas'

type Props = {
  usuario: Usuario
  repoVagas: RepositorioVagas
  aoSair: () => void
  aoAbrirCvBase: () => void
  aoAbrirCandidaturas: () => void
  aoNovaVaga: () => void
  aoAbrirVaga: (id: string) => void
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

export default function Inicio(props: Props) {
  const { usuario, repoVagas, aoSair, aoAbrirCvBase, aoAbrirCandidaturas, aoNovaVaga, aoAbrirVaga } = props
  const [vagas, setVagas] = useState<VagaResumo[] | null>(null)
  const [erro, setErro] = useState(false)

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

      <button type="button" className="botao-secundario botao-largo" onClick={aoAbrirCandidaturas}>
        Minhas candidaturas
      </button>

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
