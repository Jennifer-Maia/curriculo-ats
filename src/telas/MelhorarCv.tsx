import { useEffect, useId, useMemo, useState } from 'react'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioMelhorias, RodadaMelhorias } from '../dados/melhorias'
import { antesDe, aplicarSugestoes, NOME_SECAO, progressoPorSecao, textoFinal } from '../dominio/adaptar'
import { diagnosticarCv, type AchadoCv } from '../dominio/diagnostico-cv'
import { comResposta, itensAtuais, prepararMelhorias, type Melhoria } from '../dominio/melhorar'
import type { Cv, MelhoriaPlanaIA, SecaoCv } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import CartaoSugestao from './CartaoSugestao'
import { pedidoDeAjuste } from '../dominio/confirmar'

type Props = {
  ia: ClienteIA
  repoCv: RepositorioCv
  repoMelhorias: RepositorioMelhorias
  aoVoltar?: () => void
}

type Dados = { cv: Cv | null; textoOriginal: string; rodada: RodadaMelhorias | null }

const NOME_SECAO_CV: Record<SecaoCv, string> = {
  contato: 'Contato',
  resumo: 'Resumo',
  experiencia: 'Experiência',
  formacao: 'Formação',
  habilidades: 'Habilidades',
  geral: 'Geral',
}
const ORDEM_SECOES: SecaoCv[] = ['contato', 'resumo', 'experiencia', 'formacao', 'habilidades', 'geral']

/** Achado no formato que a IA entende: "[exp 0, bullet 1] Sem número…". */
function paraIA(a: AchadoCv): string {
  const onde =
    a.alvo?.tipo === 'bullet' ? `exp ${a.alvo.experiencia}, bullet ${a.alvo.bullet}` : (a.alvo?.tipo ?? a.secao)
  return `[${onde}] ${a.mensagem}`
}

/** Trecho curto do bullet para mostrar no diagnóstico. */
function trechoDo(cv: Cv, a: AchadoCv): string | null {
  if (a.alvo?.tipo !== 'bullet') return null
  const b = cv.experiencias[a.alvo.experiencia]?.bullets[a.alvo.bullet] ?? ''
  return b.length > 60 ? `${b.slice(0, 57)}…` : b
}

const resolvido = (m: Melhoria) => m.estado === 'aceita' || m.estado === 'editada'

function Pergunta(props: { m: Melhoria; aoResponder: (resposta: string) => Promise<void> }) {
  const { m, aoResponder } = props
  const [resposta, setResposta] = useState(m.resposta ?? '')
  const [enviando, setEnviando] = useState(false)
  const id = useId()
  if (!m.pergunta || m.estado === 'aceita' || m.estado === 'editada' || m.estado === 'recusada') return null
  return (
    <div className="pergunta campo">
      <p>
        <strong>Pergunta:</strong> {m.pergunta}
      </p>
      <label htmlFor={id}>Sua resposta</label>
      <input id={id} value={resposta} onChange={(e) => setResposta(e.target.value)} placeholder="Só o que for verdade" />
      <button
        type="button"
        className="botao-secundario"
        disabled={enviando || !resposta.trim()}
        onClick={async () => {
          setEnviando(true)
          await aoResponder(resposta.trim())
          setEnviando(false)
        }}
      >
        {enviando ? 'Reescrevendo…' : 'Reescrever com minha resposta'}
      </button>
    </div>
  )
}

export default function MelhorarCv({ ia, repoCv, repoMelhorias, aoVoltar }: Props) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const idDiag = useId()

  useEffect(() => {
    let ativo = true
    Promise.all([repoCv.carregar(), repoMelhorias.carregar()])
      .then(([salvo, rodada]) => {
        if (ativo) setDados({ cv: salvo?.cv ?? null, textoOriginal: salvo?.textoOriginal ?? '', rodada })
      })
      .catch(() => ativo && setErro('Não deu para abrir. Confira sua conexão e tente de novo.'))
    return () => {
      ativo = false
    }
  }, [repoCv, repoMelhorias])

  const cvAtual = dados?.cv ?? null
  const rodadaAtual = dados?.rodada ?? null
  const achados = useMemo(() => (cvAtual ? diagnosticarCv(cvAtual) : []), [cvAtual])
  const itens = useMemo(
    () => (cvAtual && rodadaAtual ? itensAtuais(cvAtual, rodadaAtual.itens) : []),
    [cvAtual, rodadaAtual],
  )
  const respostas = (exceto?: string) =>
    (dados?.rodada?.itens ?? []).filter((m) => m.id !== exceto && m.resposta).map((m) => m.resposta as string)

  async function gerar() {
    if (!dados?.cv) return
    setErro(null)
    setGerando(true)
    try {
      const { itens: brutos } = await ia.chamar<{ itens: MelhoriaPlanaIA[] }>('melhorar-cv', {
        cv: dados.cv,
        achados: achados.map(paraIA),
      })
      const preparados = prepararMelhorias(dados.cv, dados.textoOriginal, brutos, respostas())
      if (preparados.length === 0) {
        setErro('A IA não trouxe nenhuma melhoria útil desta vez. Tente de novo.')
        return
      }
      const rodada = await repoMelhorias.criar(preparados)
      setDados({ ...dados, rodada })
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para gerar melhorias agora. Tente de novo.')
    } finally {
      setGerando(false)
    }
  }

  /** Troca um item na rodada, grava a rodada e, se precisar, o CV base. */
  async function trocar(novo: Melhoria, cvNovo?: Cv) {
    if (!dados?.rodada) return
    const lista = dados.rodada.itens.map((m) => (m.id === novo.id ? novo : m))
    const rodada = { ...dados.rodada, itens: lista }
    setDados({ ...dados, rodada, cv: cvNovo ?? dados.cv })
    try {
      if (cvNovo) await repoCv.salvar(cvNovo, dados.textoOriginal)
      await repoMelhorias.atualizar(rodada.id, lista)
    } catch {
      setErro('Não deu para salvar. Confira a conexão; a mudança pode se perder se você sair da tela.')
    }
  }

  async function decidir(novo: Melhoria) {
    if (!dados?.cv || !dados.rodada) return
    const antigo = dados.rodada.itens.find((m) => m.id === novo.id)
    // Texto que o item deve ter no CV base agora: o novo (aceito/editado) ou o original (desfazendo).
    let texto: string | null = null
    if (resolvido(novo)) texto = textoFinal(novo)
    else if (antigo && resolvido(antigo)) texto = novo.antes
    // O CV base mudou por fora (edição, reimportação)? Então este índice pode ser de outra experiência.
    const noCv = antesDe(dados.cv, novo.alvo)?.trim()
    const esperado = [novo.antes.trim(), antigo && resolvido(antigo) ? textoFinal(antigo).trim() : null]
    if (texto !== null && (noCv === undefined || !esperado.includes(noCv))) {
      setErro('Seu CV base mudou depois desta melhoria. Gere melhorias de novo para não trocar o texto errado.')
      return
    }
    const cvNovo =
      texto === null ? undefined : aplicarSugestoes(dados.cv, [{ ...novo, estado: 'editada', editado: texto }])
    await trocar(novo, cvNovo)
  }

  async function responder(m: Melhoria, resposta: string) {
    if (!dados?.cv) return
    setErro(null)
    try {
      const { depois } = await ia.chamar<{ depois: string }>('reescrever-com-resposta', {
        cv: dados.cv,
        antes: m.antes,
        problema: m.motivo,
        pergunta: m.pergunta,
        resposta,
      })
      await trocar(comResposta(dados.cv, dados.textoOriginal, respostas(m.id), m, resposta, depois))
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para reescrever agora. Tente de novo.')
    }
  }

  /** "Pedir ajuste" (spec 0012): o pedido orienta a IA, mas não vira fato; o texto passa pela checagem de novo. */
  async function ajustar(m: Melhoria, pedido: string): Promise<string | null> {
    if (!dados?.cv) return 'Não deu para refazer agora. Tente de novo.'
    try {
      const { depois } = await ia.chamar<{ depois: string }>('reescrever-com-resposta', pedidoDeAjuste(dados.cv, m, pedido))
      await decidir(comResposta(dados.cv, dados.textoOriginal, respostas(m.id), m, m.resposta ?? '', depois))
      return null
    } catch (e) {
      return e instanceof ErroIA ? e.message : 'Não deu para refazer agora. Tente de novo.'
    }
  }

  const voltar = aoVoltar && (
    <button type="button" className="botao-secundario" onClick={aoVoltar}>
      Voltar
    </button>
  )

  if (!dados) {
    return (
      <main className="pagina pagina-estreita">
        <div className="topo-linha">{voltar}</div>
        {erro ? <p role="alert" className="erro">{erro}</p> : <p aria-busy="true">Carregando…</p>}
      </main>
    )
  }

  const { cv, rodada } = dados

  return (
    <main className="pagina pagina-estreita">
      <header className="topo">
        <div className="topo-linha">
          <h1>Melhorar CV base</h1>
          {voltar}
        </div>
        <p className="subtitulo">Sem vaga: deixa seu CV mais claro e forte. Se faltar um dado, o app pergunta.</p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {!cv ? (
        <p className="vazio">Cadastre seu CV base antes (Início → Meu CV base).</p>
      ) : (
        <>
          <section aria-labelledby={idDiag} className="diagnostico">
            <h2 id={idDiag}>Diagnóstico</h2>
            {achados.length === 0 ? (
              <p className="vazio">Nada óbvio para corrigir. A IA ainda pode sugerir textos mais fortes.</p>
            ) : (
              ORDEM_SECOES.filter((sec) => achados.some((a) => a.secao === sec)).map((sec) => (
                <div key={sec}>
                  <h3>{NOME_SECAO_CV[sec]}</h3>
                  <ul>
                    {achados
                      .filter((a) => a.secao === sec)
                      .map((a, i) => (
                        <li key={i} className={`achado achado-${a.severidade}`}>
                          {trechoDo(cv, a) && <q>{trechoDo(cv, a)}</q>} {a.mensagem}
                        </li>
                      ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          {rodada && itens.length > 0 && (
            <p className="progresso">
              {progressoPorSecao(itens).map((p) => (
                <span key={p.secao} className="selo">
                  {NOME_SECAO[p.secao]}: {p.resolvidas} de {p.total}
                </span>
              ))}
            </p>
          )}

          <button type="button" className="botao-principal" onClick={gerar} disabled={gerando}>
            {gerando ? 'Gerando… (até 1 min)' : rodada ? 'Gerar de novo' : 'Gerar melhorias'}
          </button>

          {itens.length > 0 && (
            <section aria-label="Melhorias">
              {itens.map((m) => (
                <CartaoSugestao
                  key={m.id}
                  cv={cv}
                  s={m}
                  aoMudar={decidir}
                  extra={<Pergunta m={m} aoResponder={(r) => responder(m, r)} />}
                  aoAjustar={(pedido) => ajustar(m, pedido)}
                />
              ))}
            </section>
          )}
        </>
      )}
    </main>
  )
}
