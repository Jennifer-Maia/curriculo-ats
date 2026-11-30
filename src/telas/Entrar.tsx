import { useState } from 'react'

type Props = { aoEntrar: () => Promise<void> }

export default function Entrar({ aoEntrar }: Props) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(false)

  async function entrar() {
    setErro(false)
    setEnviando(true)
    try {
      await aoEntrar() // em caso de sucesso, o navegador vai para o Google
    } catch {
      setErro(true)
      setEnviando(false)
    }
  }

  return (
    <main className="pagina pagina-entrar">
      <header className="topo">
        <h1>Currículo ATS</h1>
        <p className="subtitulo">Adapte o currículo a cada vaga — sem inventar nada.</p>
      </header>

      <button type="button" className="botao-principal" onClick={entrar} disabled={enviando}>
        Entrar com Google
      </button>

      {erro && (
        <p role="alert" className="erro">
          Não deu para entrar. Tente de novo.
        </p>
      )}
    </main>
  )
}
