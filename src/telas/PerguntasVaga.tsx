import { useId, useState } from 'react'
import type { RepositorioFatos } from '../dados/fatos'
import {
  lacunasDaVaga,
  MAXIMO_RESPOSTA_FATO,
  perguntasNovas,
  type Fato,
  type NivelFato,
  type PerguntaVaga,
} from '../dominio/fatos'
import type { RequisitoConferido } from '../dominio/requisitos'
import type { Cv, Vaga } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'

type Props = {
  ia: ClienteIA
  idVaga: string
  cv: Cv
  vaga: Vaga
  evidencias: RequisitoConferido[]
  /** Todos os fatos da pessoa (de todas as vagas). */
  fatos: Fato[]
  repoFatos: RepositorioFatos
  aoMudarFatos: (fatos: Fato[]) => void
}

const OPCOES: { nivel: NivelFato; rotulo: string }[] = [
  { nivel: 'sim', rotulo: 'Sim, já fiz' },
  { nivel: 'pouco', rotulo: 'Um pouco / estudei' },
  { nivel: 'nao', rotulo: 'Não tenho' },
]

const ROTULO_NIVEL: Record<NivelFato, string> = { sim: 'é verdade', pouco: 'sei um pouco', nao: 'não tenho' }

/** "Perguntas desta vaga" (spec 0015): uma pergunta por vez; cada resposta vira um fato meu. */
export default function PerguntasVaga({ ia, idVaga, cv, vaga, evidencias, fatos, repoFatos, aoMudarFatos }: Props) {
  const [perguntas, setPerguntas] = useState<PerguntaVaga[] | null>(null)
  const [atual, setAtual] = useState(0)
  const [nivel, setNivel] = useState<NivelFato | null>(null)
  const [resposta, setResposta] = useState('')
  const [ocupado, setOcupado] = useState<'perguntando' | 'salvando' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const idResposta = useId()
  const idGrupo = useId()

  const pergunta = perguntas?.[atual]
  const ehResultado = pergunta?.tipo === 'resultado'
  const nivelEscolhido: NivelFato | null = ehResultado ? 'sim' : nivel
  const podeSalvar =
    nivelEscolhido !== null && (nivelEscolhido === 'nao' || !ehResultado || resposta.trim().length > 0) && ocupado === null

  function limpar() {
    setNivel(null)
    setResposta('')
  }

  function proxima() {
    limpar()
    setAtual((i) => i + 1)
  }

  async function comecar() {
    setErro(null)
    setOcupado('perguntando')
    try {
      const { perguntas: vindas } = await ia.chamar<{ perguntas: PerguntaVaga[] }>('perguntar-vaga', {
        cv,
        vaga: { cargo: vaga.cargo, obrigatorios: vaga.obrigatorios, desejaveis: vaga.desejaveis, palavrasChave: vaga.palavrasChave },
        lacunas: lacunasDaVaga(cv, evidencias),
        jaRespondidos: [...new Set(fatos.map((f) => f.assunto))],
      })
      setPerguntas(perguntasNovas(vindas, fatos))
      setAtual(0)
      limpar()
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para criar as perguntas agora. Tente de novo.')
    } finally {
      setOcupado(null)
    }
  }

  async function salvar() {
    if (!pergunta || nivelEscolhido === null) return
    setErro(null)
    setOcupado('salvando')
    try {
      const salvo = await repoFatos.salvar(
        {
          assunto: pergunta.assunto,
          requisito: pergunta.requisito,
          pergunta: pergunta.pergunta,
          resposta: nivelEscolhido === 'nao' ? '' : resposta.trim(),
          nivel: nivelEscolhido,
          experiencia: pergunta.experiencia >= 0 ? pergunta.experiencia : null,
        },
        idVaga,
      )
      aoMudarFatos([...fatos, salvo])
      proxima()
    } catch {
      setErro('Não deu para salvar sua resposta. Confira a conexão e tente de novo.')
    } finally {
      setOcupado(null)
    }
  }

  async function apagar(f: Fato) {
    if (!f.id) return
    setErro(null)
    try {
      await repoFatos.excluir(f.id)
      aoMudarFatos(fatos.filter((x) => x.id !== f.id))
    } catch {
      setErro('Não deu para apagar agora. Tente de novo.')
    }
  }

  return (
    <section className="perguntas-vaga" aria-label="Perguntas desta vaga">
      <h2>Perguntas desta vaga</h2>
      <p className="dica">
        Responda o que for verdade. Suas respostas viram fatos que a IA pode usar no CV (e valem para as
        próximas vagas). Nada entra sem você aceitar.
      </p>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {!perguntas && (
        <button type="button" className="botao-secundario botao-largo" onClick={comecar} disabled={ocupado !== null}>
          {ocupado === 'perguntando' ? 'Preparando perguntas… (até 1 min)' : 'Fazer perguntas sobre esta vaga'}
        </button>
      )}

      {perguntas && perguntas.length === 0 && (
        <p className="vazio">Nada novo para perguntar: você já respondeu o que esta vaga pede. Pode gerar as sugestões.</p>
      )}

      {perguntas && pergunta && (
        <div className="cartao-pergunta">
          <p className="progresso-pergunta">
            <span>
              Pergunta {atual + 1} de {perguntas.length}
            </span>
            {pergunta.requisito && <span className="selo">{pergunta.requisito}</span>}
          </p>
          <p className="texto-pergunta" id={idGrupo}>
            {pergunta.pergunta}
          </p>

          {!ehResultado && (
            <div className="opcoes" role="radiogroup" aria-labelledby={idGrupo}>
              {OPCOES.map((o) => (
                <label key={o.nivel} className={`opcao${nivel === o.nivel ? ' opcao-escolhida' : ''}`}>
                  <input type="radio" name={`nivel-${atual}`} checked={nivel === o.nivel} onChange={() => setNivel(o.nivel)} />
                  {o.rotulo}
                </label>
              ))}
            </div>
          )}

          {nivelEscolhido !== 'nao' && (
            <div className="campo">
              <label htmlFor={idResposta}>Conte com suas palavras</label>
              <textarea
                id={idResposta}
                rows={3}
                maxLength={MAXIMO_RESPOSTA_FATO}
                value={resposta}
                placeholder={pergunta.exemplo}
                onChange={(e) => setResposta(e.target.value)}
              />
            </div>
          )}

          <div className="acoes">
            <button type="button" className="botao-principal" onClick={salvar} disabled={!podeSalvar}>
              {ocupado === 'salvando' ? 'Salvando…' : 'Salvar e próxima'}
            </button>
            <button type="button" className="botao-secundario" onClick={proxima} disabled={ocupado !== null}>
              Pular
            </button>
          </div>
        </div>
      )}

      {perguntas && perguntas.length > 0 && !pergunta && (
        <p className="sucesso">
          Pronto! Agora gere as sugestões: elas vão usar suas respostas.{' '}
          <button type="button" className="botao-link" onClick={comecar} disabled={ocupado !== null}>
            Fazer mais perguntas
          </button>
        </p>
      )}

      {fatos.length > 0 && (
        <details className="fatos">
          <summary>Seus fatos confirmados ({fatos.length})</summary>
          <ul>
            {fatos.map((f) => (
              <li key={f.id ?? f.assunto}>
                <strong>{f.assunto}</strong> ({ROTULO_NIVEL[f.nivel]}){f.resposta && `: ${f.resposta}`}{' '}
                <button type="button" className="botao-link" aria-label={`Apagar ${f.assunto}`} onClick={() => apagar(f)}>
                  Apagar
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
