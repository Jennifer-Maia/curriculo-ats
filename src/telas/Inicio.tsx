import type { Usuario } from '../auth/autenticacao'

type Props = {
  usuario: Usuario
  aviso?: string | null
  aoSair: () => void
  aoAbrirCvBase: () => void
  aoNovaVaga: () => void
}

export default function Inicio({ usuario, aviso, aoSair, aoAbrirCvBase, aoNovaVaga }: Props) {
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

      {aviso && <p className="sucesso">{aviso}</p>}

      <button type="button" className="botao-principal" onClick={aoNovaVaga}>
        Nova vaga
      </button>

      <button type="button" className="botao-secundario botao-largo" onClick={aoAbrirCvBase}>
        Meu CV base
      </button>

      <section aria-labelledby="titulo-candidaturas">
        <h2 id="titulo-candidaturas">Candidaturas recentes</h2>
        <p className="vazio">Nenhuma candidatura ainda.</p>
      </section>
    </main>
  )
}
