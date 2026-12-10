import { useId, useState, type ReactNode } from 'react'
import { NOME_SECAO, textoFinal, type Sugestao } from '../dominio/adaptar'
import type { Cv } from '../dominio/tipos'

function onde(cv: Cv, s: Sugestao): string {
  if (s.alvo.tipo === 'bullet') {
    const e = cv.experiencias[s.alvo.experiencia]
    return e ? `Experiência · ${e.cargo} — ${e.empresa}` : 'Experiência'
  }
  return NOME_SECAO[s.secao]
}

/** Uma sugestão com antes/depois e Aceitar/Editar/Recusar (Adaptar e Melhorar CV base). */
export default function CartaoSugestao<S extends Sugestao>(props: {
  cv: Cv
  s: S
  aoMudar: (s: S) => void
  /** Conteúdo extra (ex.: pergunta para a pessoa) entre o motivo e os botões. */
  extra?: ReactNode
  /** Abre as perguntas sobre o que não está no CV base (só quando bloqueada). */
  aoResponder?: () => void
  /** Pontos que a sugestão soma de fato na nota (calculado pelo app); sem isso, usa a estimativa da IA. */
  ganho?: number
}) {
  const { cv, s, aoMudar, extra, aoResponder } = props
  const ganho = props.ganho ?? s.ganho
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(textoFinal(s))
  const idTexto = useId()
  const resolvida = s.estado === 'aceita' || s.estado === 'editada' || s.estado === 'recusada'
  /** Só pergunta, ainda sem texto novo: não há o que aceitar. */
  const semMudanca = textoFinal(s).trim() === s.antes.trim()

  return (
    <article className={`sugestao sugestao-${s.estado}`}>
      <header className="sugestao-topo">
        <span className="onde">{onde(cv, s)}</span>
        {ganho > 0 && <span className="ganho">+{ganho} pts{props.ganho === undefined ? ' (estimado)' : ''}</span>}
      </header>
      <div className="diff">
        <p className={semMudanca ? '' : 'antes'}>{s.antes}</p>
        {!semMudanca && <p className="depois">{textoFinal(s)}</p>}
      </div>
      {s.motivo && <p className="motivo">Por quê: {s.motivo}</p>}
      {s.estado === 'bloqueada' && (
        <p className="aviso-bloqueio">
          Precisa de confirmação: não achei no seu CV base — {s.faltando.join(', ')}.{' '}
          {aoResponder ? 'Diga o que é verdade e eu reescrevo.' : 'Edite para tirar, ou confirme se é verdade.'}
        </p>
      )}

      {extra}

      {editando ? (
        <div className="campo">
          <label htmlFor={idTexto}>Seu texto</label>
          <textarea id={idTexto} rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="acoes-sugestao">
            <button
              type="button"
              className="botao-principal"
              onClick={() => {
                setEditando(false)
                aoMudar({ ...s, estado: 'editada', editado: texto })
              }}
            >
              Salvar edição
            </button>
            <button type="button" className="botao-secundario" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="acoes-sugestao">
          {s.estado === 'bloqueada' ? (
            <>
              {aoResponder && (
                <button type="button" className="botao-principal" onClick={aoResponder}>
                  Responder e reescrever
                </button>
              )}
              <button type="button" className="botao-secundario" onClick={() => aoMudar({ ...s, estado: 'aceita' })}>
                {aoResponder ? 'É tudo verdade, aceitar' : 'É verdade, aceitar'}
              </button>
            </>
          ) : (
            !resolvida &&
            !semMudanca && (
              <button type="button" className="botao-principal" onClick={() => aoMudar({ ...s, estado: 'aceita' })}>
                Aceitar
              </button>
            )
          )}
          <button
            type="button"
            className="botao-secundario"
            onClick={() => {
              setTexto(textoFinal(s))
              setEditando(true)
            }}
          >
            Editar
          </button>
          {s.estado !== 'recusada' && (
            <button type="button" className="botao-secundario" onClick={() => aoMudar({ ...s, estado: 'recusada' })}>
              Recusar
            </button>
          )}
          {resolvida && (
            <span className="estado">
              {s.estado === 'aceita' ? '✓ Aceita' : s.estado === 'editada' ? '✓ Editada' : 'Recusada'}
            </span>
          )}
        </div>
      )}
    </article>
  )
}

