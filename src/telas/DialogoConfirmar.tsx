import { useEffect, useId, useRef, useState } from 'react'
import type { Sugestao } from '../dominio/adaptar'
import { MAXIMO_RESPOSTA, pedidoDeReescrita, type Nivel, type Respostas } from '../dominio/confirmar'
import { ehAutoria } from '../dominio/autoria'
import type { Cv } from '../dominio/tipos'

const OPCOES: { nivel: Nivel; rotulo: string }[] = [
  { nivel: 'sim', rotulo: 'É verdade' },
  { nivel: 'pouco', rotulo: 'Sei um pouco' },
  { nivel: 'nao', rotulo: 'Não tenho' },
]

const OPCOES_AUTORIA: typeof OPCOES = [
  { nivel: 'sim', rotulo: 'Fiz sozinha' },
  { nivel: 'nao', rotulo: 'Foi em equipe' },
]

/** Caixa de diálogo: uma pergunta por item que não está no CV base (spec 0005). */
export default function DialogoConfirmar(props: {
  cv: Cv
  s: Sugestao
  iniciais: Respostas
  /** Reescreve; devolve a mensagem de erro, ou null se deu certo. */
  aoEnviar: (r: Respostas, comentario: string) => Promise<string | null>
  aoFechar: () => void
}) {
  const { cv, s, iniciais, aoEnviar, aoFechar } = props
  const [respostas, setRespostas] = useState<Respostas>(iniciais)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const id = useId()
  const idComentario = useId()

  useEffect(() => {
    // jsdom (testes) não tem showModal.
    const d = dialogo.current
    if (d?.showModal) d.showModal()
    else d?.setAttribute('open', '')
  }, [])

  const completas = s.faltando.every((t) => respostas[t])
  const ehLista = s.alvo.tipo === 'habilidades'
  const longo = completas && !ehLista && pedidoDeReescrita(cv, s, respostas, comentario).resposta.length > MAXIMO_RESPOSTA

  return (
    <dialog
      ref={dialogo}
      className="dialogo"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        if (!enviando) aoFechar()
      }}
    >
      <h2 id={id}>O que é verdade?</h2>
      <p>Isto não está no seu CV base ou não aparece nesta experiência. Responda e eu reescrevo o texto.</p>
      {s.faltando.map((t) => (
        <fieldset key={t}>
          <legend>{t}</legend>
          {(ehAutoria(t) ? OPCOES_AUTORIA : OPCOES).map((o) => (
            <label key={o.nivel}>
              <input
                type="radio"
                name={`${id}-${t}`}
                checked={respostas[t]?.nivel === o.nivel}
                onChange={() => setRespostas({ ...respostas, [t]: { detalhe: respostas[t]?.detalhe ?? '', nivel: o.nivel } })}
              />
              {o.rotulo}
            </label>
          ))}
          {!ehLista && respostas[t] && respostas[t].nivel !== 'nao' && (
            <input
              aria-label={`Quer explicar ${t}?`}
              placeholder="Quer explicar? (opcional)"
              maxLength={150}
              value={respostas[t].detalhe}
              onChange={(e) => setRespostas({ ...respostas, [t]: { ...respostas[t], detalhe: e.target.value } })}
            />
          )}
        </fieldset>
      ))}
      {!ehLista && (
        <div className="campo">
          <label htmlFor={idComentario}>Quer contar mais alguma coisa? (opcional)</label>
          <textarea
            id={idComentario}
            rows={3}
            value={comentario}
            placeholder="Ex.: usei só em projetos pessoais; foi um curso de 40 h"
            onChange={(e) => setComentario(e.target.value)}
          />
        </div>
      )}
      {longo && <p className="erro">As explicações ficaram longas demais. Encurte um pouco.</p>}
      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
      <div className="acoes-sugestao">
        <button
          type="button"
          className="botao-principal"
          disabled={!completas || longo || enviando}
          onClick={async () => {
            setErro(null)
            setEnviando(true)
            const falha = await aoEnviar(respostas, comentario)
            setEnviando(false)
            if (falha) setErro(falha)
            else aoFechar()
          }}
        >
          {enviando ? 'Reescrevendo…' : 'Reescrever'}
        </button>
        <button type="button" className="botao-secundario" disabled={enviando} onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </dialog>
  )
}
