import { useState } from 'react'
import './App.css'
import type { Autenticacao } from './auth/autenticacao'
import { useSessao } from './auth/useSessao'
import type { RepositorioCv } from './dados/cv-base'
import type { RepositorioVagas } from './dados/vagas'
import type { ClienteIA } from './ia/cliente'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'
import MeuCvBase from './telas/MeuCvBase'
import NovaVaga from './telas/NovaVaga'

type Props = { auth: Autenticacao; ia: ClienteIA; cvBase: RepositorioCv; vagas: RepositorioVagas }
type Tela = 'inicio' | 'cv-base' | 'nova-vaga'

export default function App({ auth, ia, cvBase, vagas }: Props) {
  const sessao = useSessao(auth)
  const [tela, setTela] = useState<Tela>('inicio')
  const [aviso, setAviso] = useState<string | null>(null)

  function irPara(nova: Tela) {
    setAviso(null)
    setTela(nova)
  }

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }
  if (tela === 'cv-base') {
    return <MeuCvBase ia={ia} repo={cvBase} aoVoltar={() => irPara('inicio')} />
  }
  if (tela === 'nova-vaga') {
    return (
      <NovaVaga
        ia={ia}
        repo={vagas}
        aoVoltar={() => irPara('inicio')}
        aoSalvar={() => {
          setTela('inicio')
          setAviso('Vaga salva.')
        }}
      />
    )
  }
  return (
    <Inicio
      usuario={sessao.usuario}
      aoSair={() => void auth.sair().catch(() => {})}
      aviso={aviso}
      aoAbrirCvBase={() => irPara('cv-base')}
      aoNovaVaga={() => irPara('nova-vaga')}
    />
  )
}
