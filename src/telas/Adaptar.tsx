import { useEffect, useId, useMemo, useState } from 'react'
import type { Adaptacao, RepositorioAdaptacoes } from '../dados/adaptacoes'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import { dataBR, ROTULO_STATUS, type Candidatura } from '../dominio/candidaturas'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import {
  aplicarSugestoes,
  daIA,
  prepararSugestoes,
  progressoPorSecao,
  textoFinal,
  type SecaoSugestao,
  type Sugestao,
} from '../dominio/adaptar'
import { montarAnalise } from '../dominio/analise'
import { nomeArquivoPdf } from '../dominio/cv-classico'
import { baixarPdfCv } from '../pdf/baixar'
import type { RequisitoConferido } from '../dominio/requisitos'
import type { AvaliacaoIA, Cv, SugestaoPlanaIA } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'

type Props = {
  idVaga: string
  ia: ClienteIA
  repoVagas: RepositorioVagas
  repoCv: RepositorioCv
  repoEvidencias: RepositorioEvidencias
  repoAvaliacoes: RepositorioAvaliacoes
  repoAdaptacoes: RepositorioAdaptacoes
  repoCandidaturas: RepositorioCandidaturas
  /** Gera e baixa o PDF (nos testes, uma versão falsa). */
  exportarPdf?: (cv: Cv, nomeArquivo: string) => Promise<void>
  aoVoltar?: () => void
}

type Dados = {
  vaga: VagaSalva | null
  cv: Cv | null
  textoOriginal: string
  evidencias: RequisitoConferido[]
  avaliacao: AvaliacaoIA | null
  adaptacao: Adaptacao | null
  candidatura: Candidatura | null
}

const NOME_SECAO: Record<SecaoSugestao, string> = { resumo: 'Resumo', experiencia: 'Experiência', habilidades: 'Habilidades' }
const mesAtual = () => new Date().toISOString().slice(0, 7)

function onde(cv: Cv, s: Sugestao): string {
  if (s.alvo.tipo === 'bullet') {
    const e = cv.experiencias[s.alvo.experiencia]
    return e ? `Experiência · ${e.cargo} — ${e.empresa}` : 'Experiência'
  }
  return NOME_SECAO[s.secao]
}

function CartaoSugestao(props: { cv: Cv; s: Sugestao; aoMudar: (s: Sugestao) => void }) {
  const { cv, s, aoMudar } = props
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(textoFinal(s))
  const idTexto = useId()
  const resolvida = s.estado === 'aceita' || s.estado === 'editada' || s.estado === 'recusada'

  return (
    <article className={`sugestao sugestao-${s.estado}`}>
      <header className="sugestao-topo">
        <span className="onde">{onde(cv, s)}</span>
        {s.ganho > 0 && <span className="ganho">+{s.ganho} pts (estimado)</span>}
      </header>
      <div className="diff">
        <p className="antes">{s.antes}</p>
        <p className="depois">{textoFinal(s)}</p>
      </div>
      {s.motivo && <p className="motivo">Por quê: {s.motivo}</p>}
      {s.estado === 'bloqueada' && (
        <p className="aviso-bloqueio">
          Precisa de confirmação: não achei no seu CV base — {s.faltando.join(', ')}. Edite para tirar, ou confirme se é
          verdade.
        </p>
      )}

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
            <button type="button" className="botao-secundario" onClick={() => aoMudar({ ...s, estado: 'aceita' })}>
              É verdade, aceitar
            </button>
          ) : (
            !resolvida && (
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

export default function Adaptar(props: Props) {
  const { idVaga, ia, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoAdaptacoes, repoCandidaturas, aoVoltar } = props
  const exportarPdf = props.exportarPdf ?? baixarPdfCv
  const [dados, setDados] = useState<Dados | null>(null)
  const [gerando, setGerando] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([
      repoVagas.obter(idVaga),
      repoCv.carregar(),
      repoEvidencias.carregar(idVaga),
      repoAvaliacoes.carregar(idVaga),
      repoAdaptacoes.carregar(idVaga),
      repoCandidaturas.daVaga(idVaga),
    ])
      .then(([vaga, salvo, evidencias, avaliacao, adaptacao, candidatura]) => {
        if (ativo)
          setDados({
            vaga,
            cv: salvo?.cv ?? null,
            textoOriginal: salvo?.textoOriginal ?? '',
            evidencias,
            avaliacao,
            adaptacao,
            candidatura,
          })
      })
      .catch(() => ativo && setErro('Não deu para abrir. Confira sua conexão e tente de novo.'))
    return () => {
      ativo = false
    }
  }, [idVaga, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoAdaptacoes, repoCandidaturas])

  const notas = useMemo(() => {
    if (!dados?.vaga || !dados.cv) return null
    const base = { vaga: dados.vaga, evidencias: dados.evidencias, ia: dados.avaliacao, hoje: mesAtual() }
    const adaptado = aplicarSugestoes(dados.cv, dados.adaptacao?.sugestoes ?? [])
    return {
      adaptado,
      antes: montarAnalise({ ...base, cv: dados.cv }).notaFinal,
      agora: montarAnalise({ ...base, cv: adaptado }).notaFinal,
    }
  }, [dados])

  async function gerar() {
    if (!dados?.vaga || !dados.cv) return
    const { vaga, cv, evidencias } = dados
    setErro(null)
    setGerando(true)
    try {
      const { sugestoes } = await ia.chamar<{ sugestoes: SugestaoPlanaIA[] }>('sugerir', {
        cv,
        vaga: { cargo: vaga.cargo, obrigatorios: vaga.obrigatorios, desejaveis: vaga.desejaveis, palavrasChave: vaga.palavrasChave },
        comprovados: evidencias
          .filter((e) => e.status !== 'falta')
          .map((e) => ({ requisito: e.requisito, trechos: e.trechos.map((t) => t.trecho) })),
        faltas: evidencias.filter((e) => e.status === 'falta').map((e) => e.requisito),
      })
      const preparadas = prepararSugestoes(cv, dados.textoOriginal, sugestoes.map(daIA))
      if (preparadas.length === 0) {
        setErro('A IA não trouxe nenhuma mudança útil desta vez. Tente gerar de novo.')
        return
      }
      const nota = montarAnalise({ cv, vaga, evidencias, ia: dados.avaliacao, hoje: mesAtual() }).notaFinal
      const adaptacao = await repoAdaptacoes.criar(idVaga, preparadas, cv, nota)
      setDados({ ...dados, adaptacao })
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para gerar sugestões agora. Tente de novo.')
    } finally {
      setGerando(false)
    }
  }

  async function mudar(nova: Sugestao) {
    if (!dados?.adaptacao || !dados.cv || !dados.vaga) return
    const sugestoes = dados.adaptacao.sugestoes.map((s) => (s.id === nova.id ? nova : s))
    const adaptacao = { ...dados.adaptacao, sugestoes }
    setDados({ ...dados, adaptacao })
    const cvAdaptado = aplicarSugestoes(dados.cv, sugestoes)
    const nota = montarAnalise({
      cv: cvAdaptado,
      vaga: dados.vaga,
      evidencias: dados.evidencias,
      ia: dados.avaliacao,
      hoje: mesAtual(),
    }).notaFinal
    try {
      await repoAdaptacoes.atualizar(adaptacao.idVersao, nova, cvAdaptado, nota)
    } catch {
      setErro('Não deu para salvar sua decisão. Confira a conexão; ela some se você sair da tela.')
    }
  }

  async function baixarPdf() {
    if (!dados?.cv) return
    setErro(null)
    setExportando(true)
    try {
      const cvFinal = aplicarSugestoes(dados.cv, dados.adaptacao?.sugestoes ?? [])
      await exportarPdf(cvFinal, nomeArquivoPdf(cvFinal.contato.nome, dados.vaga?.empresa ?? ''))
    } catch {
      setErro('Não deu para gerar o PDF. Tente de novo.')
    } finally {
      setExportando(false)
    }
  }

  async function registrar() {
    if (!dados) return
    setErro(null)
    setRegistrando(true)
    try {
      const candidatura = await repoCandidaturas.registrar(idVaga, dados.adaptacao?.idVersao ?? null)
      setDados((d) => d && { ...d, candidatura })
    } catch {
      setErro('Não deu para registrar a candidatura. Confira a conexão e tente de novo.')
    } finally {
      setRegistrando(false)
    }
  }

  const voltar = aoVoltar && (
    <button type="button" className="botao-secundario" onClick={aoVoltar}>
      Voltar
    </button>
  )

  if (!dados) {
    return (
      <main className="pagina">
        <div className="topo-linha">{voltar}</div>
        {erro ? <p role="alert" className="erro">{erro}</p> : <p aria-busy="true">Carregando…</p>}
      </main>
    )
  }

  const { vaga, cv, evidencias, avaliacao, adaptacao, candidatura } = dados
  const analisada = evidencias.length > 0 || avaliacao !== null

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>Adaptar CV</h1>
          {voltar}
        </div>
        <p className="subtitulo">
          {vaga ? `${vaga.cargo} · ${vaga.empresa}` : ''} — só muda o texto; nenhum fato novo entra sem você confirmar.
        </p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {!cv || !vaga ? (
        <p className="vazio">Cadastre seu CV base e a vaga antes de adaptar.</p>
      ) : !analisada ? (
        <p className="vazio">Analise a vaga primeiro (botão "Analisar meu CV para esta vaga").</p>
      ) : (
        <>
          {notas && adaptacao && (
            <section className="cartao-nota" aria-label="Nota da versão adaptada">
              <p className="nota-grande">
                {notas.antes} → {notas.agora}
                <small>/100</small>
              </p>
              <p className="decomposicao">Nota ATS do CV base → com as mudanças aceitas</p>
              <p className="progresso">
                {progressoPorSecao(adaptacao.sugestoes).map((p) => (
                  <span key={p.secao} className="selo">
                    {NOME_SECAO[p.secao]}: {p.resolvidas} de {p.total}
                  </span>
                ))}
              </p>
            </section>
          )}

          <button type="button" className="botao-principal" onClick={gerar} disabled={gerando}>
            {gerando ? 'Gerando… (até 1 min)' : adaptacao ? 'Gerar sugestões de novo' : 'Gerar sugestões'}
          </button>

          {adaptacao && (
            <section aria-label="Sugestões">
              {adaptacao.sugestoes.map((s) => (
                <CartaoSugestao key={s.id} cv={cv} s={s} aoMudar={mudar} />
              ))}
            </section>
          )}

          {notas && adaptacao && (
            <details className="previa">
              <summary>Prévia do CV adaptado</summary>
              <h3>Resumo</h3>
              <p>{notas.adaptado.resumo}</p>
              <h3>Experiência</h3>
              {notas.adaptado.experiencias.map((e, i) => (
                <div key={i}>
                  <strong>
                    {e.cargo} — {e.empresa}
                  </strong>
                  <ul>
                    {e.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <h3>Habilidades</h3>
              <p>{notas.adaptado.habilidades.join(' · ')}</p>
            </details>
          )}

          <section className="concluir" aria-label="Concluir">
            <button type="button" className="botao-secundario botao-largo" onClick={baixarPdf} disabled={exportando}>
              {exportando ? 'Gerando PDF…' : 'Baixar PDF'}
            </button>
            {candidatura ? (
              <p className="registrada">
                ✓ Candidatura registrada em {dataBR(candidatura.data)} · {ROTULO_STATUS[candidatura.status]}
              </p>
            ) : (
              <button type="button" className="botao-principal" onClick={registrar} disabled={registrando}>
                {registrando ? 'Registrando…' : 'Registrar candidatura'}
              </button>
            )}
          </section>
        </>
      )}
    </main>
  )
}
