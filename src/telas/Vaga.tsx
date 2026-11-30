import { useEffect, useState } from 'react'
import type { RepositorioCv } from '../dados/cv-base'
import type { RepositorioEvidencias } from '../dados/evidencias'
import type { RepositorioVagas, VagaSalva } from '../dados/vagas'
import { conferirLigacoes, requisitosDaVaga, type RequisitoConferido } from '../dominio/requisitos'
import type { Cv, LigacaoIA, StatusRequisito } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'

type Props = {
  idVaga: string
  ia: ClienteIA
  repoVagas: RepositorioVagas
  repoCv: RepositorioCv
  repoEvidencias: RepositorioEvidencias
  aoVoltar?: () => void
}

const ROTULO: Record<StatusRequisito, string> = { comprovado: 'Comprovado', parcial: 'Parcial', falta: 'Falta' }
const MODELO = { remoto: 'Remoto', hibrido: 'Híbrido', presencial: 'Presencial' } as const

type Dados = { vaga: VagaSalva | null; cv: Cv | null; evidencias: RequisitoConferido[] }

export default function Vaga({ idVaga, ia, repoVagas, repoCv, repoEvidencias, aoVoltar }: Props) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [comparando, setComparando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([repoVagas.obter(idVaga), repoCv.carregar(), repoEvidencias.carregar(idVaga)])
      .then(([vaga, salvo, evidencias]) => {
        if (ativo) setDados({ vaga, cv: salvo?.cv ?? null, evidencias })
      })
      .catch(() => {
        if (ativo) setErro('Não deu para abrir a vaga. Confira sua conexão e tente de novo.')
      })
    return () => {
      ativo = false
    }
  }, [idVaga, repoVagas, repoCv, repoEvidencias])

  async function comparar() {
    if (!dados?.vaga || !dados.cv) return
    setErro(null)
    setComparando(true)
    try {
      const requisitos = requisitosDaVaga(dados.vaga)
      const { ligacoes } = await ia.chamar<{ ligacoes: LigacaoIA[] }>('ligar-requisitos', {
        cv: dados.cv,
        requisitos,
      })
      const evidencias = conferirLigacoes(requisitos, ligacoes, dados.cv)
      setDados({ ...dados, evidencias })
      await repoEvidencias.salvar(idVaga, evidencias).catch(() => {
        setErro('A comparação foi feita, mas não deu para salvar. Ela some se você sair da tela.')
      })
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para comparar agora. Tente de novo.')
    } finally {
      setComparando(false)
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

  const { vaga, cv, evidencias } = dados
  if (!vaga) {
    return (
      <main className="pagina">
        <div className="topo-linha">{voltar}</div>
        <p>Vaga não encontrada.</p>
      </main>
    )
  }

  const temRequisitos = vaga.obrigatorios.length + vaga.desejaveis.length > 0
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

      <section>
        <h2>Requisitos × experiência</h2>
        {!cv ? (
          <p className="vazio">Cadastre seu CV base (no Início) para comparar com esta vaga.</p>
        ) : !temRequisitos ? (
          <p className="vazio">Esta vaga não tem requisitos cadastrados.</p>
        ) : (
          <>
            {evidencias.length > 0 && (
              <>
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
              </>
            )}
            <button type="button" className="botao-principal" onClick={comparar} disabled={comparando}>
              {comparando ? 'Comparando…' : evidencias.length > 0 ? 'Comparar de novo' : 'Comparar com meu CV'}
            </button>
          </>
        )}
      </section>
    </main>
  )
}
