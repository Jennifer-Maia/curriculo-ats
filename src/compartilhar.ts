/**
 * "Compartilhar" do Android (ticket 9). O manifest (vite.config.ts, share_target) manda o Android abrir
 * "/?title=…&text=…&url=…". Aqui viramos isso em texto + link para a tela Nova vaga.
 * Se veio só o link, a tela Nova vaga busca a descrição pela função "buscar-vaga" (qualquer site, specs 0003 e 0013)
 * ou pede para colar.
 */

export type Compartilhamento = { texto: string; link: string; soLink: boolean }

const URL_RE = /https?:\/\/[^\s<>"']+/i
/** Menos que isso não é uma descrição de vaga (é só a frase do "Confira esta vaga"). */
const MINIMO_DESCRICAO = 200

export function lerCompartilhamento(p: URLSearchParams): Compartilhamento | null {
  const titulo = (p.get('title') ?? '').trim()
  let texto = (p.get('text') ?? '').trim()
  let link = (p.get('url') ?? '').trim()
  if (!titulo && !texto && !link) return null

  const noTexto = URL_RE.exec(texto)
  if (noTexto) {
    if (!link) link = noTexto[0]
    texto = texto.replace(noTexto[0], '').trim()
  }

  if (texto.length < MINIMO_DESCRICAO) return { texto: '', link, soLink: true }
  if (titulo && !texto.includes(titulo)) texto = `${titulo}\n${texto}`
  return { texto, link, soLink: false }
}

const CHAVE = 'compartilhamento-pendente'

/**
 * Lê o compartilhamento da URL (e limpa a URL) ou o que ficou guardado antes do login.
 * Fica guardado na aba até `limpar()`, porque o login com Google recarrega a página.
 */
export function pegarCompartilhamentoPendente(): Compartilhamento | null {
  const daUrl = lerCompartilhamento(new URLSearchParams(window.location.search))
  if (daUrl) {
    sessionStorage.setItem(CHAVE, JSON.stringify(daUrl))
    window.history.replaceState(null, '', window.location.pathname)
    return daUrl
  }
  const guardado = sessionStorage.getItem(CHAVE)
  if (!guardado) return null
  try {
    return JSON.parse(guardado) as Compartilhamento
  } catch {
    return null
  }
}

pegarCompartilhamentoPendente.limpar = () => sessionStorage.removeItem(CHAVE)
