import { useState } from 'react'
import './App.css'
import type { Autenticacao } from './auth/autenticacao'
import { useSessao } from './auth/useSessao'
import type { RepositorioCv } from './dados/cv-base'
import type { ClienteIA } from './ia/cliente'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'
import MeuCvBase from './telas/MeuCvBase'

type Props = { auth: Autenticacao; ia: ClienteIA; cvBase: RepositorioCv }
type Tela = 'inicio' | 'cv-base'

export default function App({ auth, ia, cvBase }: Props) {
  const sessao = useSessao(auth)
  const [tela, setTela] = useState<Tela>('inicio')

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }
  if (tela === 'cv-base') {
    return <MeuCvBase ia={ia} repo={cvBase} aoVoltar={() => setTela('inicio')} />
  }
  return (
    <Inicio
      usuario={sessao.usuario}
      aoSair={() => void auth.sair().catch(() => {})}
      aoAbrirCvBase={() => setTela('cv-base')}
    />
  )
}
