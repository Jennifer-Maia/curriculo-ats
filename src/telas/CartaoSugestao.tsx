import { useId, useState, type ReactNode } from 'react'
import { NOME_SECAO, textoFinal, type Sugestao } from '../dominio/adaptar'
import type { Cv } from '../dominio/tipos'
import { numerosPerdidos } from '../dominio/nunca-inventar'
import { avisosDaSugestao } from '../dominio/coerencia'
import { textoDoCv } from '../dominio/nota-regras'
import { contemTermo } from '../dominio/texto'
import { MAXIMO_AJUSTE } from '../dominio/confirmar'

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
  /** "Pedir ajuste" (spec 0012): refaz o texto seguindo o pedido; devolve o erro, ou null se deu certo. */
  aoAjustar?: (pedido: string) => Promise<string | null>
}) {
  const { cv, s, aoMudar, extra, aoResponder } = props
  const ganho = props.ganho ?? s.ganho
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(textoFinal(s))
  const idTexto = useId()
  const idPedido = useId()
  const [ajustando, setAjustando] = useState(false)
  const [pedido, setPedido] = useState('')
  const [refazendo, setRefazendo] = useState(false)
  const [erroAjuste, setErroAjuste] = useState<string | null>(null)

  async function refazer() {
    if (!props.aoAjustar) return
    setErroAjuste(null)
    setRefazendo(true)
    const falha = await props.aoAjustar(pedido)
    setRefazendo(false)
    if (falha) setErroAjuste(falha)
    else {
      setAjustando(false)
      setPedido('')
    }
  }
  const resolvida = s.estado === 'aceita' || s.estado === 'editada' || s.estado === 'recusada'
  /** Só pergunta, ainda sem texto novo: não há o que aceitar. */
  const semMudanca = textoFinal(s).trim() === s.antes.trim()
  const perdidos = s.alvo.tipo === 'habilidades' || semMudanca ? [] : numerosPerdidos(s.antes, textoFinal(s))
  const avisos = semMudanca || s.estado === 'recusada' ? [] : avisosDaSugestao(cv, s.alvo, s.antes, textoFinal(s))
  /** Está no CV, mas em outra experiência (spec 0020). */
  const deOutra = s.alvo.tipo === 'bullet' ? s.faltando.filter((t) => contemTermo(textoDoCv(cv), t)) : []
  const foraDoCv = s.faltando.filter((t) => !deOutra.includes(t))
  const duvidas = [
    ...(foraDoCv.length ? [`não achei no seu CV base — ${foraDoCv.join(', ')}`] : []),
    ...(deOutra.length ? [`está no seu CV, mas não nesta experiência — ${deOutra.join(', ')}`] : []),
  ].join('; ')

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
      {perdidos.length > 0 && s.estado !== 'recusada' && (
        <p className="aviso-bloqueio">Atenção: o texto novo perdeu este número do original — {perdidos.join(', ')}.</p>
      )}
      {avisos.map((a) => (
        <p key={a} className="aviso-bloqueio">
          {a}
        </p>
      ))}
      {s.estado === 'bloqueada' && (
        <p className="aviso-bloqueio">
          Precisa de confirmação: {duvidas}.{' '}
          {aoResponder ? 'Diga o que é verdade e eu reescrevo.' : 'Edite para tirar, ou confirme se é verdade.'}
        </p>
      )}

      {extra}

      {ajustando ? (
        <div className="campo">
          <label htmlFor={idPedido}>O que ajustar?</label>
          <textarea
            id={idPedido}
            rows={3}
            maxLength={MAXIMO_AJUSTE}
            value={pedido}
            placeholder="Ex.: não sou especialista, só tenho conhecimentos"
            onChange={(e) => setPedido(e.target.value)}
          />
          {erroAjuste && (
            <p role="alert" className="erro">
              {erroAjuste}
            </p>
          )}
          <div className="acoes-sugestao">
            <button type="button" className="botao-principal" disabled={refazendo || !pedido.trim()} onClick={refazer}>
              {refazendo ? 'Refazendo…' : 'Refazer'}
            </button>
            <button type="button" className="botao-secundario" disabled={refazendo} onClick={() => setAjustando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : editando ? (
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
          {props.aoAjustar && (
            <button type="button" className="botao-secundario" onClick={() => setAjustando(true)}>
              Pedir ajuste
            </button>
          )}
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

