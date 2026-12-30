import { useEffect, useMemo, useState } from 'react'
import type { Adaptacao, RepositorioAdaptacoes } from '../dados/adaptacoes'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import { dataBR, ROTULO_STATUS, type Candidatura } from '../dominio/candidaturas'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioFatos } from '../dados/fatos'
import { faltasSemFatos, fatosParaIA, textoDosFatos, type Fato } from '../dominio/fatos'
import PerguntasVaga from './PerguntasVaga'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import {
  aplicarSugestoes,
  daIA,
  prepararSugestoes,
  montarAdaptado,
  progressoPorSecao,
  sugestoesVigentes,
  NOME_SECAO,
  type Sugestao,
} from '../dominio/adaptar'
import { foiEnviada } from '../dominio/organizar'
import CartaoSugestao from './CartaoSugestao'
import DialogoConfirmar from './DialogoConfirmar'
import CartaoVeredito from './CartaoVeredito'
import {
  aplicarAjuste,
  aplicarRespostas,
  melhorResumo,
  pedidoDeResumoForte,
  pedidoDeAjuste,
  pedidoDeReescrita,
  reescreverHabilidades,
  type Respostas,
} from '../dominio/confirmar'
import { notaRapida } from '../dominio/nota-rapida'
import { montarAnalise } from '../dominio/analise'
import { nomeArquivoPdf } from '../dominio/cv-classico'
import { baixarPdfCv } from '../pdf/baixar'
import type { RequisitoConferido } from '../dominio/requisitos'
import type { AvaliacaoIA, Cv, SugestaoPlanaIA } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import { analisarCvParaVaga } from '../ia/analisar'

type Props = {
  idVaga: string
  ia: ClienteIA
  repoVagas: RepositorioVagas
  repoCv: RepositorioCv
  repoEvidencias: RepositorioEvidencias
  repoAvaliacoes: RepositorioAvaliacoes
  repoAdaptacoes: RepositorioAdaptacoes
  repoCandidaturas: RepositorioCandidaturas
  /** Fatos da pessoa (spec 0015). */
  repoFatos: RepositorioFatos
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
  fatos: Fato[]
  /** Projetos fora do CV desta vaga (spec 0019). */
  ocultos: string[]
}

const mesAtual = () => new Date().toISOString().slice(0, 7)

/** Texto importado do CV + o que a pessoa confirmou nas perguntas: fontes de fatos do "nunca inventar". */
const fonteDeFatos = (d: Dados) => [d.textoOriginal, textoDosFatos(d.fatos)].filter(Boolean).join('\n')

export default function Adaptar(props: Props) {
  const { idVaga, ia, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoAdaptacoes, repoCandidaturas, repoFatos, aoVoltar } =
    props
  const exportarPdf = props.exportarPdf ?? baixarPdfCv
  const [dados, setDados] = useState<Dados | null>(null)
  const [gerando, setGerando] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  /** Sugestão com a caixa de perguntas aberta e respostas já dadas nesta tela. */
  const [perguntando, setPerguntando] = useState<Sugestao | null>(null)
  const [respostas, setRespostas] = useState<Respostas>({})
  /** "Calcular nota depois" (spec 0014): em andamento, e se já calculou alguma vez nesta tela. */
  const [calculando, setCalculando] = useState(false)
  const [jaCalculou, setJaCalculou] = useState(false)
  /** Obrigatórios em falta na última análise do CV adaptado (para o veredito). */
  const [faltasDepois, setFaltasDepois] = useState<number | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([
      repoVagas.obter(idVaga),
      repoCv.carregar(),
      repoEvidencias.carregar(idVaga),
      repoAvaliacoes.carregar(idVaga),
      repoAdaptacoes.carregar(idVaga),
      repoCandidaturas.daVaga(idVaga),
      // Sem a tabela de fatos (ou fora do ar), o resto da tela continua funcionando.
      repoFatos.listar().catch(() => [] as Fato[]),
    ])
      .then(([vaga, salvo, evidencias, avaliacao, adaptacao, candidatura, fatos]) => {
        if (ativo)
          setDados({
            vaga,
            cv: salvo?.cv ?? null,
            textoOriginal: salvo?.textoOriginal ?? '',
            evidencias,
            avaliacao,
            adaptacao,
            candidatura,
            fatos,
            ocultos: adaptacao?.projetosOcultos ?? [],
          })
      })
      .catch(() => ativo && setErro('Não deu para abrir. Confira sua conexão e tente de novo.'))
    return () => {
      ativo = false
    }
  }, [idVaga, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoAdaptacoes, repoCandidaturas, repoFatos])

  const notas = useMemo(() => {
    if (!dados?.vaga || !dados.cv) return null
    const base = { vaga: dados.vaga, evidencias: dados.evidencias, ia: dados.avaliacao, hoje: mesAtual() }
    const cv = dados.cv
    const nota = (c: Cv) => montarAnalise({ ...base, cv: c }).notaFinal
    const sugestoes = sugestoesVigentes(cv, dados.adaptacao?.sugestoes ?? [])
    const adaptado = montarAdaptado(cv, sugestoes, dados.ocultos)
    const antes = nota(cv)
    // Quanto cada sugestão soma de verdade na nota, se for aceita (mesma conta da nota "com as mudanças").
    const ganhos = new Map(
      sugestoes.map((s) => {
        const sozinha = { ...s, estado: s.estado === 'editada' ? ('editada' as const) : ('aceita' as const) }
        return [s.id, Math.max(0, nota(aplicarSugestoes(cv, [sozinha])) - antes)]
      }),
    )
    return { adaptado, antes, agora: nota(adaptado), ganhos }
  }, [dados])

  /** Resumo fraco volta uma vez para a IA (spec 0020). Se falhar, fica o primeiro, com o aviso no cartão. */
  async function reforcarResumo(d: Dados, vaga: VagaSalva, cv: Cv, s: Sugestao): Promise<Sugestao> {
    const pedido = pedidoDeResumoForte(cv, vaga, s)
    if (!pedido) return s
    try {
      const { depois } = await ia.chamar<{ depois: string }>('reescrever-com-resposta', pedido)
      return melhorResumo(cv, s, aplicarRespostas(cv, fonteDeFatos(d), s, {}, depois))
    } catch {
      return s
    }
  }

  async function gerar() {
    if (!dados?.vaga || !dados.cv) return
    const { vaga, cv, evidencias, fatos } = dados
    setErro(null)
    setGerando(true)
    try {
      const { sugestoes } = await ia.chamar<{ sugestoes: SugestaoPlanaIA[] }>('sugerir', {
        cv,
        vaga: { cargo: vaga.cargo, obrigatorios: vaga.obrigatorios, desejaveis: vaga.desejaveis, palavrasChave: vaga.palavrasChave },
        comprovados: evidencias
          .filter((e) => e.status !== 'falta')
          .map((e) => ({ requisito: e.requisito, trechos: e.trechos.map((t) => t.trecho) })),
        faltas: faltasSemFatos(
          evidencias.filter((e) => e.status === 'falta').map((e) => e.requisito),
          fatos,
        ),
        fatos: fatosParaIA(fatos),
      })
      // O que a pessoa confirmou nas perguntas também conta como fonte de fatos ("nunca inventar").
      const preparadas = prepararSugestoes(cv, fonteDeFatos(dados), sugestoes.map(daIA), {
        vaga,
        confirmados: textoDosFatos(fatos),
        negados: fatos.filter((f) => f.nivel === 'nao').map((f) => f.assunto),
      })
      if (preparadas.length === 0) {
        setErro('A IA não trouxe nenhuma mudança útil desta vez. Tente gerar de novo.')
        return
      }
      const finais = await Promise.all(preparadas.map((s) => reforcarResumo(dados, vaga, cv, s)))
      const nota = montarAnalise({ cv, vaga, evidencias, ia: dados.avaliacao, hoje: mesAtual() }).notaFinal
      const adaptacao = await repoAdaptacoes.criar(idVaga, finais, montarAdaptado(cv, [], dados.ocultos), nota)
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
    // O texto mudou: a nota depois (de outro texto) deixa de valer.
    const adaptacao = { ...dados.adaptacao, sugestoes, notaDepois: null }
    setDados({ ...dados, adaptacao })
    setFaltasDepois(null)
    const cvAdaptado = montarAdaptado(dados.cv, sugestoes, dados.ocultos)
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

  /** Põe ou tira um projeto do CV desta vaga; o CV base não muda. */
  async function alternarProjeto(nome: string) {
    if (!dados?.cv || !dados.vaga) return
    const ocultos = dados.ocultos.includes(nome) ? dados.ocultos.filter((n) => n !== nome) : [...dados.ocultos, nome]
    const adaptacao = dados.adaptacao && { ...dados.adaptacao, notaDepois: null }
    setDados({ ...dados, ocultos, adaptacao })
    setFaltasDepois(null)
    if (!adaptacao) return
    const adaptado = montarAdaptado(dados.cv, adaptacao.sugestoes, ocultos)
    const nota = montarAnalise({
      cv: adaptado,
      vaga: dados.vaga,
      evidencias: dados.evidencias,
      ia: dados.avaliacao,
      hoje: mesAtual(),
    }).notaFinal
    try {
      await repoAdaptacoes.salvarConteudo(adaptacao.idVersao, adaptado, nota)
    } catch {
      setErro('Não deu para salvar a escolha dos projetos. Confira a conexão; ela some se você sair da tela.')
    }
  }

  /** Reescreve com as respostas; devolve a mensagem de erro, ou null se deu certo. */
  /** "Pedir ajuste" (spec 0012); devolve a mensagem de erro, ou null se deu certo. */
  async function ajustar(s: Sugestao, pedido: string): Promise<string | null> {
    if (!dados?.cv) return 'Não deu para refazer agora. Tente de novo.'
    try {
      const { depois } = await ia.chamar<{ depois: string }>('reescrever-com-resposta', pedidoDeAjuste(dados.cv, s, pedido))
      await mudar(aplicarAjuste(dados.cv, fonteDeFatos(dados), s, respostas, depois, textoDosFatos(dados.fatos)))
      return null
    } catch (e) {
      return e instanceof ErroIA ? e.message : 'Não deu para refazer agora. Tente de novo.'
    }
  }

  async function responder(s: Sugestao, r: Respostas, comentario = ''): Promise<string | null> {
    if (!dados?.cv) return 'Não deu para reescrever agora. Tente de novo.'
    try {
      const novo =
        s.alvo.tipo === 'habilidades'
          ? reescreverHabilidades(s, r)
          : (await ia.chamar<{ depois: string }>('reescrever-com-resposta', pedidoDeReescrita(dados.cv, s, r, comentario)))
              .depois
      const nova = aplicarRespostas(dados.cv, fonteDeFatos(dados), s, r, novo, textoDosFatos(dados.fatos))
      setRespostas((antes) => ({ ...antes, ...r }))
      await mudar(nova)
      return null
    } catch (e) {
      return e instanceof ErroIA ? e.message : 'Não deu para reescrever agora. Tente de novo.'
    }
  }

  /** "Calcular nota depois": análise completa (com IA) do CV adaptado. Não substitui a análise do CV base. */
  async function calcularNotaDepois() {
    if (!dados?.vaga || !dados.adaptacao || !notas) return
    setErro(null)
    setCalculando(true)
    try {
      const { evidencias, avaliacao } = await analisarCvParaVaga(ia, dados.vaga, notas.adaptado)
      const nota = montarAnalise({ cv: notas.adaptado, vaga: dados.vaga, evidencias, ia: avaliacao, hoje: mesAtual() }).notaFinal
      setDados((d) => (d?.adaptacao ? { ...d, adaptacao: { ...d.adaptacao, notaDepois: nota } } : d))
      setFaltasDepois(evidencias.filter((e) => e.obrigatorio && e.status === 'falta').length)
      setJaCalculou(true)
      await repoAdaptacoes
        .salvarNotaDepois(dados.adaptacao.idVersao, nota)
        .catch(() => setErro('Calculei a nota, mas não deu para salvar. Confira a conexão.'))
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para calcular a nota agora. Tente de novo.')
    } finally {
      setCalculando(false)
    }
  }

  async function baixarPdf() {
    if (!dados?.cv) return
    setErro(null)
    setExportando(true)
    try {
      const cvFinal = montarAdaptado(dados.cv, dados.adaptacao?.sugestoes ?? [], dados.ocultos)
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

  const { vaga, cv, evidencias, avaliacao, candidatura } = dados
  const vigentes = cv ? sugestoesVigentes(cv, dados.adaptacao?.sugestoes ?? []) : []
  const antigas = (dados.adaptacao?.sugestoes.length ?? 0) - vigentes.length
  const adaptacao = dados.adaptacao && { ...dados.adaptacao, sugestoes: vigentes }
  const analisada = evidencias.length > 0 || avaliacao !== null
  const notaDepois = antigas > 0 ? null : (adaptacao?.notaDepois ?? null)
  const projetos = cv?.projetos ?? []
  const textoVaga = vaga ? [vaga.texto, ...vaga.obrigatorios, ...vaga.desejaveis, ...vaga.palavrasChave].join('\n') : ''
  const temMudanca =
    dados.ocultos.length > 0 ||
    (adaptacao?.sugestoes.some((s) => s.estado === 'aceita' || s.estado === 'editada') ?? false)
  const obrigatorios = evidencias.filter((e) => e.obrigatorio)
  const faltasBase = obrigatorios.filter((e) => e.status === 'falta').length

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
        // Computador: duas colunas (nota e perguntas | sugestões). Celular: uma coluna, nesta ordem.
        <div className="colunas">
          <div className="coluna-lateral">
          {notas && adaptacao && (
            <section className="cartao-nota" aria-label="Nota da versão adaptada">
              <div className="antes-depois">
                <div>
                  <p className="rotulo-nota">Antes</p>
                  <p className="nota-grande" aria-label="Nota antes">
                    {notas.antes}
                    <small>/100</small>
                  </p>
                </div>
                <span className="seta" aria-hidden="true">
                  →
                </span>
                <div>
                  <p className="rotulo-nota">Depois</p>
                  {notaDepois !== null ? (
                    <p className="nota-grande" aria-label="Nota depois">
                      {notaDepois}
                      <small>/100</small>
                    </p>
                  ) : (
                    <p className="nota-grande nota-pendente">?</p>
                  )}
                </div>
              </div>
              {notaDepois !== null ? (
                <p className="decomposicao">
                  {notaDepois - notas.antes >= 0 ? '+' : ''}
                  {notaDepois - notas.antes} pontos com a adaptação (análise completa: regras + IA)
                </p>
              ) : (
                <>
                  <p className="dica">
                    {temMudanca
                      ? 'Calcule para ver a nota real do CV adaptado (análise completa, como a da vaga).'
                      : 'Aceite ou edite sugestões e depois calcule a nota.'}
                  </p>
                  <button
                    type="button"
                    className="botao-principal"
                    onClick={calcularNotaDepois}
                    disabled={calculando || !temMudanca}
                  >
                    {calculando
                      ? 'Calculando… (até 1 min)'
                      : jaCalculou
                        ? 'Recalcular nota depois da adaptação'
                        : 'Calcular nota depois da adaptação'}
                  </button>
                </>
              )}
              <CartaoVeredito
                nota={notaDepois ?? notas.antes}
                obrigatoriosEmFalta={notaDepois !== null ? (faltasDepois ?? faltasBase) : faltasBase}
                totalObrigatorios={obrigatorios.length}
              />
              <p className="dica">Estimativa rápida, sem IA, com as mudanças aceitas: {notas.agora}/100</p>
              <p className="progresso">
                {progressoPorSecao(adaptacao.sugestoes).map((p) => (
                  <span key={p.secao} className="selo">
                    {NOME_SECAO[p.secao]}: {p.resolvidas} de {p.total}
                  </span>
                ))}
              </p>
            </section>
          )}

          <PerguntasVaga
            ia={ia}
            idVaga={idVaga}
            cv={cv}
            vaga={vaga}
            evidencias={evidencias}
            fatos={dados.fatos}
            repoFatos={repoFatos}
            aoMudarFatos={(fatos) => setDados((d) => d && { ...d, fatos })}
          />

          <button type="button" className="botao-principal" onClick={gerar} disabled={gerando}>
            {gerando ? 'Gerando… (até 1 min)' : adaptacao ? 'Gerar sugestões de novo' : 'Gerar sugestões'}
          </button>
          </div>

          <div className="coluna-principal">

          {antigas > 0 && (
            <p className="aviso-bloqueio">
              Seu CV base mudou depois desta adaptação: {antigas}{' '}
              {antigas === 1 ? 'sugestão antiga foi ignorada' : 'sugestões antigas foram ignoradas'}. Analise a vaga de novo e
              gere novas sugestões.
            </p>
          )}

          {adaptacao && (
            <section aria-label="Sugestões">
              {adaptacao.sugestoes.map((s) => (
                <CartaoSugestao
                  key={s.id}
                  cv={cv}
                  s={s}
                  ganho={notas?.ganhos.get(s.id) ?? 0}
                  aoMudar={mudar}
                  aoResponder={() => setPerguntando(s)}
                  aoAjustar={(pedido) => ajustar(s, pedido)}
                />
              ))}
            </section>
          )}

          {perguntando && (
            <DialogoConfirmar
              key={perguntando.id}
              cv={cv}
              s={perguntando}
              iniciais={Object.fromEntries(perguntando.faltando.filter((t) => respostas[t]).map((t) => [t, respostas[t]]))}
              aoEnviar={(r, comentario) => responder(perguntando, r, comentario)}
              aoFechar={() => setPerguntando(null)}
            />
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
              {(notas.adaptado.projetos ?? []).length > 0 && <h3>Projetos</h3>}
              {(notas.adaptado.projetos ?? []).map((p, i) => (
                <div key={i}>
                  <strong>{p.nome}</strong>
                  <ul>
                    {p.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <h3>Habilidades</h3>
              <p>{notas.adaptado.habilidades.join(' · ')}</p>
            </details>
          )}

          {projetos.length > 0 && (
            <fieldset className="projetos-vaga">
              <legend>Projetos neste currículo</legend>
              <p className="dica">Deixe os 2 ou 3 que mais combinam com a vaga. Seu CV base não muda.</p>
              {projetos.map((p, i) => {
                const combina = notaRapida(textoVaga, [p.nome, ...p.bullets].join('\n')).tem
                return (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={!dados.ocultos.includes(p.nome)}
                      onChange={() => alternarProjeto(p.nome)}
                    />{' '}
                    {p.nome}
                    {combina.length > 0 && <small> · combina: {combina.join(', ')}</small>}
                  </label>
                )
              })}
            </fieldset>
          )}

          <section className="concluir" aria-label="Concluir">
            <button type="button" className="botao-secundario botao-largo" onClick={baixarPdf} disabled={exportando}>
              {exportando ? 'Gerando PDF…' : 'Baixar PDF'}
            </button>
            {candidatura && foiEnviada(candidatura.status) ? (
              <p className="registrada">
                ✓ Candidatura registrada em {dataBR(candidatura.data)} · {ROTULO_STATUS[candidatura.status]}
              </p>
            ) : (
              <button type="button" className="botao-principal" onClick={registrar} disabled={registrando}>
                {registrando ? 'Registrando…' : 'Registrar candidatura'}
              </button>
            )}
          </section>
          </div>
        </div>
      )}
    </main>
  )
}
