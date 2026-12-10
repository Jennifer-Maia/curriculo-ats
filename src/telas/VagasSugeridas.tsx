import { useCallback, useEffect, useState } from 'react'
import type { RepositorioCv } from '../dados/cv-base'
import { NOME_FONTE, type Decisao, type RepositorioSugestoes, type VagaSugerida } from '../dados/sugestoes'
import { notaRapida, ordenarSugestoes, type NotaRapida } from '../dominio/nota-rapida'
import { ErroIA } from '../ia/cliente'

type Props = {
  repo: RepositorioSugestoes
  repoCv: RepositorioCv
  aoTrazer: (v: VagaSugerida) => void
  aoVoltar: () => void
}

type Item = VagaSugerida & NotaRapida

const data = (iso: string | null) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : ''

/** Vagas sugeridas da Sólides, Gupy e Joonow (specs 0008 a 0010). */
export default function VagasSugeridas({ repo, repoCv, aoTrazer, aoVoltar }: Props) {
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  const carregar = useCallback(async (): Promise<Item[]> => {
    const [lista, salvo] = await Promise.all([repo.listar(), repoCv.carregar()])
    const textoCv = salvo ? `${JSON.stringify(salvo.cv)}\n${salvo.textoOriginal}` : ''
    return ordenarSugestoes(lista.map((v) => ({ ...v, ...notaRapida(`${v.cargo}\n${v.descricao}`, textoCv) })))
  }, [repo, repoCv])

  useEffect(() => {
    let ativo = true
    carregar()
      .then((l) => ativo && setItens(l))
      .catch(() => ativo && setErro('Não deu para carregar as vagas sugeridas.'))
    return () => {
      ativo = false
    }
  }, [carregar])

  async function buscarAgora() {
    setErro(null)
    setAviso(null)
    setOcupado('buscar')
    try {
      const { novas, falhas } = await repo.buscarAgora()
      const quantas = novas === 0 ? 'Nenhuma vaga nova por enquanto.' : novas === 1 ? '1 vaga nova.' : `${novas} vagas novas.`
      const falhou = falhas.length ? ` Não consegui buscar na ${falhas.map((f) => NOME_FONTE[f]).join(' nem na ')} agora.` : ''
      setAviso(quantas + falhou)
      setItens(await carregar())
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não consegui buscar vagas agora.')
    } finally {
      setOcupado(null)
    }
  }

  async function decidir(v: Item, decisao: Decisao) {
    setErro(null)
    setOcupado(v.id)
    try {
      if (decisao === 'descartada') {
        await repo.decidir(v.id, decisao)
        setItens((l) => l && l.filter((x) => x.id !== v.id))
      } else {
        const { nota: _nota, tem: _tem, falta: _falta, ...vaga } = v
        aoTrazer(vaga)
      }
    } catch {
      setErro('Não deu para salvar. Tente de novo.')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>Vagas sugeridas</h1>
          <button type="button" className="botao-secundario" onClick={aoVoltar}>
            Voltar
          </button>
        </div>
        <p className="subtitulo">
          Vagas remotas de dados (júnior e pleno) da Sólides, da Gupy e da Joonow, buscadas todo dia às 8h. A nota rápida só compara as
          tecnologias da vaga com o seu CV; a nota ATS de verdade sai ao analisar.
        </p>
      </header>

      <button type="button" className="botao-secundario botao-largo" disabled={ocupado !== null} onClick={buscarAgora}>
        {ocupado === 'buscar' ? 'Buscando…' : 'Buscar agora'}
      </button>
      {aviso && <p className="sucesso">{aviso}</p>}
      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {!erro && itens === null && <p aria-busy="true">Carregando…</p>}
      {itens?.length === 0 && <p className="vazio">Nenhuma vaga sugerida no momento.</p>}
      {itens && itens.length > 0 && (
        <ul className="lista-vagas">
          {itens.map((v) => (
            <li key={v.id}>
              <div className="item-vaga">
                <strong>{v.cargo || 'Vaga sem título'}</strong>
                <span>
                  <span className="selo">{NOME_FONTE[v.fonte]}</span>
                  {' · '}
                  {[v.empresa, v.contrato, v.salario, data(v.publicadaEm)].filter(Boolean).join(' · ')}
                  {v.nota !== null && (
                    <>
                      {' · '}
                      <span className="selo selo-status">Nota rápida {v.nota}</span>
                    </>
                  )}
                </span>
                {v.falta.length > 0 && <span className="dica">Falta: {v.falta.join(', ')}</span>}
              </div>
              <div className="acoes-sugestao">
                <button type="button" className="botao-secundario" disabled={ocupado !== null} onClick={() => decidir(v, 'trazida')}>
                  Trazer para analisar
                </button>
                <button type="button" className="botao-secundario" disabled={ocupado !== null} onClick={() => decidir(v, 'descartada')}>
                  Não dá match
                </button>
                {v.link && (
                  <a className="botao-secundario" href={v.link} target="_blank" rel="noreferrer">
                    Abrir na {NOME_FONTE[v.fonte]}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
