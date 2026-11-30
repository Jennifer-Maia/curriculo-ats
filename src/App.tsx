import { useState } from 'react'
import './App.css'
import { useSessao } from './auth/useSessao'
import type { Servicos } from './servicos'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'
import MeuCvBase from './telas/MeuCvBase'
import NovaVaga from './telas/NovaVaga'
import Vaga from './telas/Vaga'

type Tela = { nome: 'inicio' } | { nome: 'cv-base' } | { nome: 'nova-vaga' } | { nome: 'vaga'; id: string }

export default function App({ servicos }: { servicos: Servicos }) {
  const { auth, ia, cvBase, vagas, evidencias, avaliacoes } = servicos
  const sessao = useSessao(auth)
  const [tela, setTela] = useState<Tela>({ nome: 'inicio' })
  const inicio = () => setTela({ nome: 'inicio' })

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }

  switch (tela.nome) {
    case 'cv-base':
      return <MeuCvBase ia={ia} repo={cvBase} aoVoltar={inicio} />
    case 'nova-vaga':
      return <NovaVaga ia={ia} repo={vagas} aoVoltar={inicio} aoSalvar={(id) => setTela({ nome: 'vaga', id })} />
    case 'vaga':
      return (
        <Vaga
          idVaga={tela.id}
          ia={ia}
          repoVagas={vagas}
          repoCv={cvBase}
          repoEvidencias={evidencias}
          repoAvaliacoes={avaliacoes}
          aoVoltar={inicio}
        />
      )
    default:
      return (
        <Inicio
          usuario={sessao.usuario}
          repoVagas={vagas}
          aoSair={() => void auth.sair().catch(() => {})}
          aoAbrirCvBase={() => setTela({ nome: 'cv-base' })}
          aoNovaVaga={() => setTela({ nome: 'nova-vaga' })}
          aoAbrirVaga={(id) => setTela({ nome: 'vaga', id })}
        />
      )
  }
}
