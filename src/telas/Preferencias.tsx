import { useEffect, useState } from 'react'
import type { RepositorioPreferencias } from '../dados/preferencias'
import { listaDeTexto, ROTULO_MODELO } from '../dominio/preferencias'
import type { ModeloTrabalho } from '../dominio/tipos'
import Campo from './Campo'

type Props = { repo: RepositorioPreferencias; aoVoltar?: () => void }

const MODELOS: ModeloTrabalho[] = ['remoto', 'hibrido', 'presencial']

/** "8.000" ou "8000" → 8000; vazio → null; inválido → NaN. */
const lerValor = (t: string) => (t.trim() === '' ? null : Number(t.replace(/\./g, '').replace(',', '.')))

export default function Preferencias({ repo, aoVoltar }: Props) {
  const [carregado, setCarregado] = useState(false)
  const [areas, setAreas] = useState('')
  const [modelos, setModelos] = useState<ModeloTrabalho[]>([])
  const [salMin, setSalMin] = useState('')
  const [salMax, setSalMax] = useState('')
  const [locais, setLocais] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    repo
      .carregar()
      .then((p) => {
        if (!ativo) return
        setAreas(p.areasAlvo.join(', '))
        setModelos(p.modelos)
        setSalMin(p.salarioMin?.toString() ?? '')
        setSalMax(p.salarioMax?.toString() ?? '')
        setLocais(p.locais.join(', '))
        setCarregado(true)
      })
      .catch(() => ativo && setErro('Não deu para carregar suas preferências. Confira a conexão.'))
    return () => {
      ativo = false
    }
  }, [repo])

  const mudou = <T,>(set: (v: T) => void) => (v: T) => {
    setSalvo(false)
    set(v)
  }

  async function salvar() {
    setErro(null)
    const min = lerValor(salMin)
    const max = lerValor(salMax)
    if (Number.isNaN(min) || Number.isNaN(max)) return setErro('Salário: use só números (ex.: 8000).')
    if (min !== null && max !== null && min > max) return setErro('O salário mínimo está maior que o máximo.')
    setSalvando(true)
    try {
      await repo.salvar({
        areasAlvo: listaDeTexto(areas),
        modelos: MODELOS.filter((m) => modelos.includes(m)),
        salarioMin: min,
        salarioMax: max,
        locais: listaDeTexto(locais),
      })
      setSalvo(true)
    } catch {
      setErro('Não deu para salvar. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="pagina pagina-estreita">
      <header className="topo">
        <div className="topo-linha">
          <h1>Preferências</h1>
          {aoVoltar && (
            <button type="button" className="botao-secundario" onClick={aoVoltar}>
              Voltar
            </button>
          )}
        </div>
        <p className="subtitulo">Usadas para dizer se cada vaga combina com o que você procura.</p>
      </header>

      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
      {!carregado && !erro && <p aria-busy="true">Carregando…</p>}

      {carregado && (
        <form
          className="formulario"
          onSubmit={(e) => {
            e.preventDefault()
            void salvar()
          }}
        >
          <Campo
            rotulo="Áreas-alvo (separe por vírgula)"
            valor={areas}
            aoMudar={mudou(setAreas)}
            dica="Engenharia de Dados, Analytics"
          />

          <fieldset className="campo">
            <legend>Modelo de trabalho</legend>
            {MODELOS.map((m) => (
              <label key={m} className="opcao">
                <input
                  type="checkbox"
                  checked={modelos.includes(m)}
                  onChange={(e) =>
                    mudou(setModelos)(e.target.checked ? [...modelos, m] : modelos.filter((x) => x !== m))
                  }
                />
                {ROTULO_MODELO[m]}
              </label>
            ))}
          </fieldset>

          <div className="linha-dupla">
            <Campo rotulo="Salário mínimo (R$/mês)" valor={salMin} aoMudar={mudou(setSalMin)} />
            <Campo rotulo="Salário máximo (R$/mês)" valor={salMax} aoMudar={mudou(setSalMax)} />
          </div>

          <Campo rotulo="Locais (cidades onde aceita ir ao escritório)" valor={locais} aoMudar={mudou(setLocais)} dica="Curitiba" />

          <div className="acoes-sugestao">
            <button type="submit" className="botao-principal" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            {salvo && <span className="registrada">Salvo ✓</span>}
          </div>
        </form>
      )}
    </main>
  )
}
