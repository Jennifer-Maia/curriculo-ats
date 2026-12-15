import { useEffect, useId, useMemo, useState } from 'react'
import type { RepositorioCandidaturas } from '../dados/candidaturas'
import { dataBR, ROTULO_STATUS, type Candidatura } from '../dominio/candidaturas'
import { foiEnviada } from '../dominio/organizar'
import type { RepositorioPreferencias } from '../dados/preferencias'
import { aderencia, type Preferencias } from '../dominio/preferencias'
import type { RepositorioAvaliacoes } from '../dados/avaliacoes'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import { montarAnalise } from '../dominio/analise'
import { PESO_REGRAS_NA_FINAL } from '../dominio/nota-regras'
import CartaoVeredito from './CartaoVeredito'
import type { RequisitoConferido } from '../dominio/requisitos'
import type { AvaliacaoIA, Cv, SecaoCv, StatusRequisito } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import { analisarCvParaVaga } from '../ia/analisar'

type Props = {
  idVaga: string
  ia: ClienteIA
  repoVagas: RepositorioVagas
  repoCv: RepositorioCv
  repoEvidencias: RepositorioEvidencias
  repoAvaliacoes: RepositorioAvaliacoes
  repoPreferencias: RepositorioPreferencias
  repoCandidaturas: RepositorioCandidaturas
  aoVoltar?: () => void
  aoAdaptar?: () => void
}

const ROTULO: Record<StatusRequisito, string> = { comprovado: 'Comprovado', parcial: 'Parcial', falta: 'Falta' }
const MODELO = { remoto: 'Remoto', hibrido: 'Híbrido', presencial: 'Presencial' } as const
const FAIXA = { otimo: 'Ótimo', bom: 'Bom', melhorar: 'Precisa melhorar' } as const
const SECAO: Record<SecaoCv, string> = {
  contato: 'Contato',
  resumo: 'Resumo',
  experiencia: 'Experiência',
  formacao: 'Formação',
  habilidades: 'Habilidades',
  geral: 'Geral',
}
const SEVERIDADE = { alta: 'Alta', media: 'Média', baixa: 'Baixa' } as const

const ROTULO_CRITERIO = { modelo: 'Modelo', area: 'Área', local: 'Local' } as const

type Dados = {
  vaga: VagaSalva | null
  cv: Cv | null
  evidencias: RequisitoConferido[]
  avaliacao: AvaliacaoIA | null
  prefs: Preferencias | null
  candidatura: Candidatura | null
}

const mesAtual = () => new Date().toISOString().slice(0, 7)

export default function Vaga(props: Props) {
  const { idVaga, ia, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoPreferencias, repoCandidaturas, aoVoltar, aoAdaptar } = props
  const [dados, setDados] = useState<Dados | null>(null)
  const [analisando, setAnalisando] = useState(false)
  const [marcando, setMarcando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const idNota = useId()
  const idPalavras = useId()
  const idPontos = useId()

  useEffect(() => {
    let ativo = true
    Promise.all([
      repoVagas.obter(idVaga),
      repoCv.carregar(),
      repoEvidencias.carregar(idVaga),
      repoAvaliacoes.carregar(idVaga),
      // preferências são extra: se falhar, a tela abre sem elas
      repoPreferencias.carregar().catch(() => null),
      repoCandidaturas.daVaga(idVaga),
    ])
      .then(([vaga, salvo, evidencias, avaliacao, prefs, candidatura]) => {
        if (ativo) setDados({ vaga, cv: salvo?.cv ?? null, evidencias, avaliacao, prefs, candidatura })
      })
      .catch(() => {
        if (ativo) setErro('Não deu para abrir a vaga. Confira sua conexão e tente de novo.')
      })
    return () => {
      ativo = false
    }
  }, [idVaga, repoVagas, repoCv, repoEvidencias, repoAvaliacoes, repoPreferencias, repoCandidaturas])

  const analise = useMemo(() => {
    if (!dados?.vaga || !dados.cv || (dados.evidencias.length === 0 && !dados.avaliacao)) return null
    return montarAnalise({ cv: dados.cv, vaga: dados.vaga, evidencias: dados.evidencias, ia: dados.avaliacao, hoje: mesAtual() })
  }, [dados])

  async function analisar() {
    if (!dados?.vaga || !dados.cv) return
    const { vaga, cv } = dados
    setErro(null)
    setAnalisando(true)
    try {
      const { evidencias, avaliacao } = await analisarCvParaVaga(ia, vaga, cv)
      setDados((d) => d && { ...d, evidencias, avaliacao })
      await Promise.all([repoEvidencias.salvar(idVaga, evidencias), repoAvaliacoes.salvar(idVaga, avaliacao)]).catch(() => {
        setErro('A análise foi feita, mas não deu para salvar. Ela some se você sair da tela.')
      })
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para analisar agora. Tente de novo.')
    } finally {
      setAnalisando(false)
    }
  }

  async function marcar(status: 'salva' | 'desisti') {
    setErro(null)
    setMarcando(true)
    try {
      const candidatura = await repoCandidaturas.marcar(idVaga, status)
      setDados((d) => d && { ...d, candidatura })
    } catch {
      setErro('Não deu para salvar sua escolha. Tente de novo.')
    } finally {
      setMarcando(false)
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

  const { vaga, cv, evidencias, candidatura } = dados
  if (!vaga) {
    return (
      <main className="pagina">
        <div className="topo-linha">{voltar}</div>
        <p>Vaga não encontrada.</p>
      </main>
    )
  }

  const ader = dados.prefs ? aderencia(dados.prefs, vaga) : null
  const contagem = (s: StatusRequisito) => evidencias.filter((e) => e.status === s).length

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>{vaga.cargo || 'Vaga sem título'}</h1>
          {voltar}
        </div>
        <p className="subtitulo">
          {[vaga.empresa, vaga.modelo && MODELO[vaga.modelo]].filter(Boolean).join(' · ')}
          {vaga.link && (
            <>
              {' · '}
              <a href={vaga.link} target="_blank" rel="noreferrer">
                ver anúncio
              </a>
            </>
          )}
        </p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {/* Computador: duas colunas (nota e decisão | detalhes). Celular: uma coluna, nesta ordem. */}
      <div className="colunas">
      <div className="coluna-lateral">
      <section className="decisao" aria-label="Sua decisão">
        {candidatura && foiEnviada(candidatura.status) ? (
          <p className="registrada">
            ✓ Candidatura registrada em {dataBR(candidatura.data)} · {ROTULO_STATUS[candidatura.status]}
          </p>
        ) : (
          <>
            {candidatura?.status === 'salva' && <p className="registrada">✓ Está em "Para candidatar"</p>}
            {candidatura?.status === 'desisti' && <p className="vazio">Está em "Descartadas"</p>}
            <div className="acoes-sugestao">
              {candidatura?.status !== 'salva' && (
                <button type="button" className="botao-secundario" disabled={marcando} onClick={() => marcar('salva')}>
                  Quero me candidatar
                </button>
              )}
              {candidatura?.status !== 'desisti' && (
                <button type="button" className="botao-secundario" disabled={marcando} onClick={() => marcar('desisti')}>
                  Não dá match
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {ader && ader.total > 0 && (
        <section className="aderencia" aria-label="Combina com você">
          <h2>
            Combina com você: {ader.combina} de {ader.total}
          </h2>
          <ul>
            {ader.itens.map((i) => (
              <li key={i.criterio} className={`aderencia-${i.status}`}>
                <span>
                  {ROTULO_CRITERIO[i.criterio]}: {i.detalhe}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!cv ? (
        <p className="vazio">Cadastre seu CV base (no Início) para analisar esta vaga.</p>
      ) : (
        <button type="button" className="botao-principal" onClick={analisar} disabled={analisando}>
          {analisando ? 'Analisando… (até 1 min)' : analise ? 'Analisar de novo' : 'Analisar meu CV para esta vaga'}
        </button>
      )}

      {analise && aoAdaptar && (
        <button type="button" className="botao-principal botao-destaque" onClick={aoAdaptar}>
          Adaptar meu CV para esta vaga
        </button>
      )}

      {analise && (
          <section className={`cartao-nota faixa-${analise.faixa}`} aria-labelledby={idNota}>
            <h2 id={idNota}>Nota ATS</h2>
            <p className="nota-grande">
              {analise.notaFinal}
              <small>/100</small> <span className="faixa">{FAIXA[analise.faixa]}</span>
            </p>
            <p className="decomposicao">
              Regras: {analise.regras.total}/100 ({Math.round(PESO_REGRAS_NA_FINAL * 100)}%)
              {analise.notaIA !== null && (
                <>
                  {' · '}IA: {analise.notaIA}/100 ({Math.round((1 - PESO_REGRAS_NA_FINAL) * 100)}%)
                </>
              )}
            </p>
            {analise.resumoIA && <p>{analise.resumoIA}</p>}
            <CartaoVeredito
              nota={analise.notaFinal}
              obrigatoriosEmFalta={evidencias.filter((e) => e.obrigatorio && e.status === 'falta').length}
              totalObrigatorios={evidencias.filter((e) => e.obrigatorio).length}
            />
            <details>
              <summary>Como a parte de regras foi calculada</summary>
              <ul>
                {analise.regras.partes.map((p) => (
                  <li key={p.id}>
                    {p.nome}: {Math.round(p.pontos * 10) / 10} de {p.peso}
                  </li>
                ))}
              </ul>
            </details>
          </section>
      )}
      </div>

      <div className="coluna-principal">
      {analise && (
        <>
          {analise.palavras.tem.length + analise.palavras.falta.length > 0 && (
            <section aria-labelledby={idPalavras}>
              <h2 id={idPalavras}>Palavras-chave</h2>
              <p className="chips">
                {analise.palavras.tem.map((p) => (
                  <span key={p} className="selo selo-comprovado" title="Está no seu CV">
                    {p}
                  </span>
                ))}
                {analise.palavras.falta.map((p) => (
                  <span key={p} className="selo selo-falta" title="Não está no seu CV">
                    {p}
                  </span>
                ))}
              </p>
              <p className="dica">Verde: está no seu CV. Vermelho: não está. Só use as que você tem de verdade.</p>
            </section>
          )}

          {analise.achadosPorSecao.length > 0 && (
            <section aria-labelledby={idPontos}>
              <h2 id={idPontos}>Pontos de melhoria</h2>
              {analise.achadosPorSecao.map((g) => (
                <div key={g.secao} className="grupo-achados">
                  <h3>{SECAO[g.secao]}</h3>
                  <ul>
                    {g.achados.map((a, i) => (
                      <li key={i}>
                        <span className={`selo severidade-${a.severidade}`}>{SEVERIDADE[a.severidade]}</span> {a.mensagem}
                        {a.trecho && <blockquote>“{a.trecho}”</blockquote>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {evidencias.length > 0 && (
        <section>
          <h2>Requisitos × experiência</h2>
          <p className="resumo-status">
            <span className="selo selo-comprovado">{contagem('comprovado')} comprovados</span>
            <span className="selo selo-parcial">{contagem('parcial')} parciais</span>
            <span className="selo selo-falta">{contagem('falta')} faltando</span>
          </p>
          <ul className="lista-requisitos" aria-label="Requisitos × experiência">
            {evidencias.map((e, i) => (
              <li key={i} className={`requisito requisito-${e.status}`}>
                <div className="requisito-linha">
                  <strong>{e.requisito}</strong>
                  {!e.obrigatorio && <span className="desejavel"> (desejável)</span>}
                  <span className={`selo selo-${e.status}`}>{ROTULO[e.status]}</span>
                </div>
                {e.trechos.map((t, j) => (
                  <blockquote key={j}>“{t.trecho}”</blockquote>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      </div>
    </main>
  )
}
