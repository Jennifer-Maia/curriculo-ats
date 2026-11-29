import './App.css'

export default function App() {
  return (
    <main className="pagina">
      <header className="topo">
        <h1>Currículo ATS</h1>
        <p className="subtitulo">Adapte o currículo a cada vaga — sem inventar nada.</p>
      </header>

      <button type="button" className="botao-principal" disabled title="Em breve">
        Nova vaga
      </button>

      <section aria-labelledby="titulo-candidaturas">
        <h2 id="titulo-candidaturas">Candidaturas recentes</h2>
        <p className="vazio">Nenhuma candidatura ainda.</p>
      </section>
    </main>
  )
}
