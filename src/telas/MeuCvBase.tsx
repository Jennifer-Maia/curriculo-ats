import { useEffect, useId, useMemo, useState } from 'react'
import type { RepositorioCv } from '../dados/cv-base'
import { conferirExtracao } from '../dominio/conferir-extracao'
import type { Cv } from '../dominio/tipos'
import { ErroIA, type ClienteIA } from '../ia/cliente'
import { limparCv } from '../dominio/limpar-cv'
import EditorCv from './EditorCv'

type Props = { ia: ClienteIA; repo: RepositorioCv; aoVoltar?: () => void }

type Etapa = 'carregando' | 'colar' | 'separando' | 'editar'

function mensagemDe(e: unknown, padrao: string) {
  return e instanceof ErroIA ? e.message : padrao
}

export default function MeuCvBase({ ia, repo, aoVoltar }: Props) {
  const [etapa, setEtapa] = useState<Etapa>('carregando')
  const [texto, setTexto] = useState('')
  const [cv, setCv] = useState<Cv | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const idTexto = useId()
  const idAlertas = useId()

  useEffect(() => {
    let ativo = true
    repo
      .carregar()
      .then((salvo) => {
        if (!ativo) return
        if (salvo) {
          setCv(salvo.cv)
          setTexto(salvo.textoOriginal)
          setEtapa('editar')
        } else {
          setEtapa('colar')
        }
      })
      .catch(() => {
        if (!ativo) return
        setErro('Não deu para carregar seu CV base. Tente de novo.')
        setEtapa('colar')
      })
    return () => {
      ativo = false
    }
  }, [repo])

  const alertas = useMemo(() => (cv ? conferirExtracao(cv, texto) : []), [cv, texto])

  async function separar() {
    setErro(null)
    setAviso(null)
    setEtapa('separando')
    try {
      setCv(await ia.chamar<Cv>('extrair-cv', { texto }))
      setEtapa('editar')
    } catch (e) {
      setErro(mensagemDe(e, 'Não deu para separar as seções. Tente de novo.'))
      setEtapa('colar')
    }
  }

  async function salvar() {
    if (!cv) return
    setErro(null)
    setAviso(null)
    setSalvando(true)
    try {
      const limpo = limparCv(cv)
      await repo.salvar(limpo, texto)
      setCv(limpo)
      setAviso('CV base salvo.')
    } catch {
      setErro('Não deu para salvar. Confira sua conexão e tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="pagina">
      <header className="topo">
        <div className="topo-linha">
          <h1>Meu CV base</h1>
          {aoVoltar && (
            <button type="button" className="botao-secundario" onClick={aoVoltar}>
              Voltar
            </button>
          )}
        </div>
        <p className="subtitulo">Tudo o que o app sugerir vai sair daqui. Nada é inventado.</p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {etapa === 'carregando' && <p aria-busy="true">Carregando…</p>}

      {(etapa === 'colar' || etapa === 'separando') && (
        <section className="campo">
          <label htmlFor={idTexto}>Texto do seu currículo</label>
          <textarea
            id={idTexto}
            rows={14}
            value={texto}
            placeholder="Abra seu CV, selecione tudo (Ctrl+A), copie e cole aqui."
            onChange={(e) => setTexto(e.target.value)}
          />
          <button
            type="button"
            className="botao-principal"
            onClick={separar}
            disabled={etapa === 'separando' || texto.trim().length < 50}
          >
            {etapa === 'separando' ? 'Separando…' : 'Separar seções'}
          </button>
        </section>
      )}

      {etapa === 'editar' && cv && (
        <>
          {alertas.length > 0 && (
            <section className="alertas" aria-labelledby={idAlertas}>
              <h2 id={idAlertas}>Confira estes pontos</h2>
              <p>Estes itens não aparecem iguais no texto que você colou. Corrija ou apague se a IA errou:</p>
              <ul>
                {alertas.map((a, i) => (
                  <li key={i}>
                    <strong>{a.secao}:</strong> “{a.trecho}” — não achei {a.faltando.join(', ')}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <EditorCv cv={cv} aoMudar={setCv} />

          {aviso && <p className="sucesso">{aviso}</p>}
          <div className="acoes">
            <button type="button" className="botao-principal" onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar CV base'}
            </button>
            <button type="button" className="botao-secundario" onClick={() => setEtapa('colar')}>
              Reimportar
            </button>
          </div>
        </>
      )}
    </main>
  )
}
