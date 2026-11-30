import './App.css'
import type { Autenticacao } from './auth/autenticacao'
import { useSessao } from './auth/useSessao'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'

export default function App({ auth }: { auth: Autenticacao }) {
  const sessao = useSessao(auth)

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }
  return <Inicio usuario={sessao.usuario} aoSair={() => void auth.sair().catch(() => {})} />
}
