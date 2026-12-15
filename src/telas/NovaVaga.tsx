import { useEffect, useId, useRef, useState } from 'react'
import type { RepositorioVagas } from '../dados/vagas'
import type { ModeloTrabalho, VagaExtraida } from '../dominio/tipos'
import { ehLinkDeVaga, ErroIA, type BuscadorVaga, type ClienteIA } from '../ia/cliente'
import Campo from './Campo'

type Props = {
  ia: ClienteIA
  repo: RepositorioVagas
  /** Busca a descrição pelo link (qualquer site público). Sem ele, só dá para colar o texto. */
  buscador?: BuscadorVaga
  aoSalvar: (idVaga: string) => void
  aoVoltar?: () => void
  /** Preenchidos quando a vaga chega pelo "Compartilhar" do Android. */
  textoInicial?: string
  linkInicial?: string
}

const linhas = (texto: string) => texto.split('\n')
const limpa = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean)

export default function NovaVaga({ ia, repo, buscador, aoSalvar, aoVoltar, textoInicial = '', linkInicial = '' }: Props) {
  const [texto, setTexto] = useState(textoInicial)
  const [link, setLink] = useState(linkInicial)
  const [nome, setNome] = useState('')
  const [vaga, setVaga] = useState<VagaExtraida | null>(null)
  const [ocupado, setOcupado] = useState<'buscando' | 'lendo' | 'salvando' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const idModelo = useId()

  /** `cargoDaPagina`: cargo que veio do link; vale mais que o da IA, mas o "Nome da vaga" digitado vale mais ainda. */
  async function ler(textoVaga = texto, cargoDaPagina = '') {
    setErro(null)
    setOcupado('lendo')
    try {
      const lida = await ia.chamar<VagaExtraida>('extrair-vaga', { texto: textoVaga })
      const cargo = nome.trim() || cargoDaPagina.trim()
      setVaga(cargo ? { ...lida, cargo } : lida)
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para ler a vaga. Tente de novo.')
    } finally {
      setOcupado(null)
    }
  }

  async function buscarELer(endereco: string) {
    if (!buscador) return
    setErro(null)
    setOcupado('buscando')
    let textoBuscado: string
    let cargoBuscado: string
    try {
      const buscada = await buscador.buscar(endereco)
      textoBuscado = buscada.texto
      cargoBuscado = buscada.cargo
      setTexto(buscada.texto)
      setLink(buscada.link)
    } catch (e) {
      setErro(e instanceof ErroIA ? e.message : 'Não deu para buscar a vaga pelo link. Cole o texto da vaga.')
      setOcupado(null)
      return
    }
    await ler(textoBuscado, cargoBuscado)
  }

  // Veio só o link pelo Compartilhar: busca sozinho (uma vez, mesmo no StrictMode).
  const jaBuscou = useRef(false)
  useEffect(() => {
    if (jaBuscou.current || !buscador || textoInicial || !ehLinkDeVaga(linkInicial)) return
    jaBuscou.current = true
    void buscarELer(linkInicial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function salvar() {
    if (!vaga) return
    setErro(null)
    setOcupado('salvando')
    try {
      const id = await repo.criar({
        ...vaga,
        obrigatorios: limpa(vaga.obrigatorios),
        desejaveis: limpa(vaga.desejaveis),
        palavrasChave: limpa(vaga.palavrasChave),
        valores: limpa(vaga.valores),
        texto,
        link: link.trim(),
      })
      aoSalvar(id)
    } catch {
      setErro('Não deu para salvar a vaga. Confira sua conexão e tente de novo.')
      setOcupado(null)
    }
  }

  const mudar = (mudanca: Partial<VagaExtraida>) => vaga && setVaga({ ...vaga, ...mudanca })

  return (
    <main className="pagina pagina-estreita">
      <header className="topo">
        <div className="topo-linha">
          <h1>Nova vaga</h1>
          {aoVoltar && (
            <button type="button" className="botao-secundario" onClick={aoVoltar}>
              Voltar
            </button>
          )}
        </div>
        <p className="subtitulo">Cole o link da vaga (de qualquer site) ou a descrição completa. O app separa o que importa.</p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}

      {!vaga && (
        <section>
          {ocupado === 'buscando' && <p className="aviso-compartilhar">Buscando a vaga pelo link…</p>}
          {linkInicial && !textoInicial && ocupado !== 'buscando' && !texto && (
            <p className="aviso-compartilhar">
              Você compartilhou só o link. Abra a vaga, copie a descrição completa e cole no "Texto da vaga".{' '}
              <a href={linkInicial} target="_blank" rel="noreferrer">
                Abrir a vaga
              </a>
            </p>
          )}
          <Campo rotulo="Nome da vaga (opcional)" valor={nome} aoMudar={setNome} dica="Ex.: Engenheiro de Dados Pleno" />
          <Campo rotulo="Texto da vaga" valor={texto} multilinha linhas={12} aoMudar={setTexto} />
          <Campo rotulo="Link da vaga (opcional)" valor={link} aoMudar={setLink} dica="https://…" />
          {buscador && (
            <button
              type="button"
              className="botao-secundario"
              onClick={() => buscarELer(link)}
              disabled={ocupado !== null || !ehLinkDeVaga(link)}
            >
              {ocupado === 'buscando' ? 'Buscando…' : 'Buscar pelo link'}
            </button>
          )}
          <button
            type="button"
            className="botao-principal"
            onClick={() => ler()}
            disabled={ocupado !== null || texto.trim().length < 50}
          >
            {ocupado === 'lendo' ? 'Lendo…' : 'Ler vaga'}
          </button>
        </section>
      )}

      {vaga && (
        <>
          <fieldset>
            <legend>Vaga</legend>
            <Campo rotulo="Cargo" valor={vaga.cargo} aoMudar={(v) => mudar({ cargo: v })} />
            <Campo rotulo="Empresa" valor={vaga.empresa} aoMudar={(v) => mudar({ empresa: v })} />
            <div className="campo">
              <label htmlFor={idModelo}>Modelo de trabalho</label>
              <select
                id={idModelo}
                value={vaga.modelo ?? ''}
                onChange={(e) => mudar({ modelo: (e.target.value || null) as ModeloTrabalho | null })}
              >
                <option value="">Não informado</option>
                <option value="remoto">Remoto</option>
                <option value="hibrido">Híbrido</option>
                <option value="presencial">Presencial</option>
              </select>
            </div>
          </fieldset>

          <fieldset>
            <legend>Requisitos</legend>
            <Campo
              rotulo="Requisitos obrigatórios (um por linha)"
              valor={vaga.obrigatorios.join('\n')}
              multilinha
              aoMudar={(v) => mudar({ obrigatorios: linhas(v) })}
            />
            <Campo
              rotulo="Desejáveis (um por linha)"
              valor={vaga.desejaveis.join('\n')}
              multilinha
              aoMudar={(v) => mudar({ desejaveis: linhas(v) })}
            />
            <Campo
              rotulo="Palavras-chave (uma por linha)"
              valor={vaga.palavrasChave.join('\n')}
              multilinha
              aoMudar={(v) => mudar({ palavrasChave: linhas(v) })}
            />
            <Campo
              rotulo="Valores da empresa (um por linha)"
              valor={vaga.valores.join('\n')}
              multilinha
              aoMudar={(v) => mudar({ valores: linhas(v) })}
            />
          </fieldset>

          <div className="acoes">
            <button type="button" className="botao-principal" onClick={salvar} disabled={ocupado !== null}>
              {ocupado === 'salvando' ? 'Salvando…' : 'Salvar vaga'}
            </button>
            <button type="button" className="botao-secundario" onClick={() => setVaga(null)}>
              Ler de novo
            </button>
          </div>
        </>
      )}
    </main>
  )
}
