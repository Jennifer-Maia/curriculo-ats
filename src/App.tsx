import { useEffect, useRef, useState } from 'react'
import './App.css'
import { useSessao } from './auth/useSessao'
import { pegarCompartilhamentoPendente, type Compartilhamento } from './compartilhar'
import type { Grupo } from './dominio/organizar'
import type { Servicos } from './servicos'
import Entrar from './telas/Entrar'
import Moldura, { type Destino } from './telas/Moldura'
import Inicio from './telas/Inicio'
import MeuCvBase from './telas/MeuCvBase'
import NovaVaga from './telas/NovaVaga'
import Vaga from './telas/Vaga'
import Adaptar from './telas/Adaptar'
import Candidaturas from './telas/Candidaturas'
import Preferencias from './telas/Preferencias'
import MelhorarCv from './telas/MelhorarCv'
import VagasSugeridas from './telas/VagasSugeridas'
import { textoDaSugestao, type VagaSugerida } from './dados/sugestoes'

type Tela =
  | { nome: 'inicio' }
  | { nome: 'cv-base' }
  | { nome: 'nova-vaga' }
  | { nome: 'vaga'; id: string }
  | { nome: 'adaptar'; id: string }
  | { nome: 'candidaturas' }
  | { nome: 'preferencias' }
  | { nome: 'melhorar' }
  | { nome: 'sugeridas' }

export default function App({ servicos }: { servicos: Servicos }) {
  const { auth, ia, cvBase, vagas, evidencias, avaliacoes, adaptacoes, candidaturas, preferencias, melhorias, sugestoes, fatos } = servicos
  const sessao = useSessao(auth)
  // Vaga compartilhada pelo Android (fica guardada até sair da Nova vaga, mesmo se precisar logar antes).
  const [compartilhado, setCompartilhado] = useState<Compartilhamento | null>(() => pegarCompartilhamentoPendente())
  const [tela, setTela] = useState<Tela>(() => (compartilhado ? { nome: 'nova-vaga' } : { nome: 'inicio' }))
  // Guardada aqui para voltar na mesma aba depois de abrir uma vaga.
  const [aba, setAba] = useState<Grupo | null>(null)
  // Sugestão da Sólides sendo trazida para a Nova vaga (vira "trazida" só quando a vaga é salva).
  const [sugestao, setSugestao] = useState<VagaSugerida | null>(null)
  const inicio = () => setTela({ nome: 'inicio' })
  const esquecerCompartilhado = () => {
    pegarCompartilhamentoPendente.limpar()
    setCompartilhado(null)
  }

  /** Tela anterior de cada tela: o mesmo para o botão Voltar e para o gesto de voltar do celular. */
  const voltar = () => {
    switch (tela.nome) {
      case 'melhorar':
        return setTela({ nome: 'cv-base' })
      case 'adaptar':
        return setTela({ nome: 'vaga', id: tela.id })
      case 'nova-vaga':
        esquecerCompartilhado()
        if (sugestao) {
          setSugestao(null)
          return setTela({ nome: 'sugeridas' })
        }
        return inicio()
      default:
        return inicio()
    }
  }

  // Gesto/botão de voltar do celular: fora do Início, mantém uma entrada a mais no histórico do
  // navegador; o "voltar" do sistema a consome e o app volta uma tela, em vez de fechar.
  const voltarAtual = useRef(voltar)
  const ignorarProximoVoltar = useRef(false)
  useEffect(() => {
    voltarAtual.current = voltar
  })
  useEffect(() => {
    const dentro = tela.nome !== 'inicio'
    const marcado = (window.history.state as { curriculoAts?: boolean } | null)?.curriculoAts === true
    if (dentro && !marcado) window.history.pushState({ curriculoAts: true }, '')
    else if (!dentro && marcado) {
      ignorarProximoVoltar.current = true
      window.history.back()
    }
  }, [tela])
  useEffect(() => {
    const aoVoltarDoSistema = () => {
      if (ignorarProximoVoltar.current) ignorarProximoVoltar.current = false
      else voltarAtual.current()
    }
    window.addEventListener('popstate', aoVoltarDoSistema)
    return () => window.removeEventListener('popstate', aoVoltarDoSistema)
  }, [])

  if (sessao.tipo === 'carregando') {
    return <main className="pagina" aria-busy="true" />
  }
  if (sessao.tipo === 'fora') {
    return <Entrar aoEntrar={() => auth.entrarComGoogle()} />
  }
  const usuario = sessao.usuario

  /** Atalhos da navegação (spec 0016). */
  const ir = (destino: Destino) => {
    if (destino === 'nova-vaga') {
      esquecerCompartilhado()
      setSugestao(null)
    }
    setTela({ nome: destino })
  }

  return (
    <Moldura atual={tela.nome} aoIr={ir}>
      {conteudo()}
    </Moldura>
  )

  function conteudo() {
    switch (tela.nome) {
      case 'cv-base':
        return <MeuCvBase ia={ia} repo={cvBase} aoVoltar={voltar} aoMelhorar={() => setTela({ nome: 'melhorar' })} />
      case 'melhorar':
        return (
          <MelhorarCv ia={ia} repoCv={cvBase} repoMelhorias={melhorias} aoVoltar={voltar} />
        )
      case 'nova-vaga':
        return (
          <NovaVaga
            ia={ia}
            repo={vagas}
            buscador={servicos.buscarVaga}
            textoInicial={sugestao ? textoDaSugestao(sugestao) : compartilhado?.texto}
            linkInicial={sugestao ? sugestao.link : compartilhado?.link}
            aoVoltar={voltar}
            aoSalvar={(id) => {
              esquecerCompartilhado()
              if (sugestao) void sugestoes.decidir(sugestao.id, 'trazida').catch(() => {})
              setSugestao(null)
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
            aoVoltar={voltar}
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
            repoFatos={fatos}
            aoVoltar={voltar}
          />
        )
      case 'sugeridas':
        return (
          <VagasSugeridas
            repo={sugestoes}
            repoCv={cvBase}
            aoVoltar={voltar}
            aoTrazer={(v) => {
              setSugestao(v)
              setTela({ nome: 'nova-vaga' })
            }}
          />
        )
      case 'preferencias':
        return <Preferencias repo={preferencias} aoVoltar={voltar} />
      case 'candidaturas':
        return <Candidaturas repo={candidaturas} aoVoltar={voltar} aoAbrirVaga={(id) => setTela({ nome: 'vaga', id })} />
      default:
        return (
          <Inicio
            usuario={usuario}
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
            aoAbrirSugeridas={() => setTela({ nome: 'sugeridas' })}
            aoAbrirVaga={(id) => setTela({ nome: 'vaga', id })}
          />
        )
    }
  }
}
