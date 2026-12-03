import { useState } from 'react'
import './App.css'
import { useSessao } from './auth/useSessao'
import { pegarCompartilhamentoPendente, type Compartilhamento } from './compartilhar'
import type { Grupo } from './dominio/organizar'
import type { Servicos } from './servicos'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'
import MeuCvBase from './telas/MeuCvBase'
import NovaVaga from './telas/NovaVaga'
import Vaga from './telas/Vaga'
import Adaptar from './telas/Adaptar'
import Candidaturas from './telas/Candidaturas'
import Preferencias from './telas/Preferencias'
import MelhorarCv from './telas/MelhorarCv'

type Tela =
  | { nome: 'inicio' }
  | { nome: 'cv-base' }
  | { nome: 'nova-vaga' }
  | { nome: 'vaga'; id: string }
  | { nome: 'adaptar'; id: string }
  | { nome: 'candidaturas' }
  | { nome: 'preferencias' }
  | { nome: 'melhorar' }

export default function App({ servicos }: { servicos: Servicos }) {
  const { auth, ia, cvBase, vagas, evidencias, avaliacoes, adaptacoes, candidaturas, preferencias, melhorias } = servicos
  const sessao = useSessao(auth)
  // Vaga compartilhada pelo Android (fica guardada até sair da Nova vaga, mesmo se precisar logar antes).
  const [compartilhado, setCompartilhado] = useState<Compartilhamento | null>(() => pegarCompartilhamentoPendente())
  const [tela, setTela] = useState<Tela>(() => (compartilhado ? { nome: 'nova-vaga' } : { nome: 'inicio' }))
  // Guardada aqui para voltar na mesma aba depois de abrir uma vaga.
  const [aba, setAba] = useState<Grupo | null>(null)
  const inicio = () => setTela({ nome: 'inicio' })
  const esquecerCompartilhado = () => {
    pegarCompartilhamentoPendente.limpar()
    setCompartilhado(null)
  }

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }

  switch (tela.nome) {
    case 'cv-base':
      return <MeuCvBase ia={ia} repo={cvBase} aoVoltar={inicio} aoMelhorar={() => setTela({ nome: 'melhorar' })} />
    case 'melhorar':
      return (
        <MelhorarCv ia={ia} repoCv={cvBase} repoMelhorias={melhorias} aoVoltar={() => setTela({ nome: 'cv-base' })} />
      )
    case 'nova-vaga':
      return (
        <NovaVaga
          ia={ia}
          repo={vagas}
          buscador={servicos.buscarVaga}
          textoInicial={compartilhado?.texto}
          linkInicial={compartilhado?.link}
          aoVoltar={() => {
            esquecerCompartilhado()
            inicio()
          }}
          aoSalvar={(id) => {
            esquecerCompartilhado()
            setTela({ nome: 'vaga', id })
          }}
        />
      )
    case 'vaga':
      return (
        <Vaga
          idVaga={tela.id}
          ia={ia}
          repoVagas={vagas}
          repoCv={cvBase}
          repoEvidencias={evidencias}
          repoAvaliacoes={avaliacoes}
          repoPreferencias={preferencias}
          repoCandidaturas={candidaturas}
          aoVoltar={inicio}
          aoAdaptar={() => setTela({ nome: 'adaptar', id: tela.id })}
        />
      )
    case 'adaptar':
      return (
        <Adaptar
          idVaga={tela.id}
          ia={ia}
          repoVagas={vagas}
          repoCv={cvBase}
          repoEvidencias={evidencias}
          repoAvaliacoes={avaliacoes}
          repoAdaptacoes={adaptacoes}
          repoCandidaturas={candidaturas}
          aoVoltar={() => setTela({ nome: 'vaga', id: tela.id })}
        />
      )
    case 'preferencias':
      return <Preferencias repo={preferencias} aoVoltar={inicio} />
    case 'candidaturas':
      return <Candidaturas repo={candidaturas} aoVoltar={inicio} aoAbrirVaga={(id) => setTela({ nome: 'vaga', id })} />
    default:
      return (
        <Inicio
          usuario={sessao.usuario}
          repoVagas={vagas}
          repoCandidaturas={candidaturas}
          repoAvaliacoes={avaliacoes}
          aba={aba}
          aoMudarAba={setAba}
          aoSair={() => void auth.sair().catch(() => {})}
          aoAbrirCvBase={() => setTela({ nome: 'cv-base' })}
          aoAbrirCandidaturas={() => setTela({ nome: 'candidaturas' })}
          aoAbrirPreferencias={() => setTela({ nome: 'preferencias' })}
          aoNovaVaga={() => setTela({ nome: 'nova-vaga' })}
          aoAbrirVaga={(id) => setTela({ nome: 'vaga', id })}
        />
      )
  }
}
