/**
 * Busca a descrição de uma vaga pelo link (spec 0003: LinkedIn; spec 0013: qualquer site público). Sem IA.
 * Só abre endereços públicos (ver `enderecoPermitido`), para a função não acessar a rede interna.
 */

export type Baixado = { status: number; url: string; html: string }

export type DependenciasBuscarVaga = {
  /** Devolve o id do usuário logado, ou null. */
  autenticar(req: Request): Promise<string | null>
  /** GET seguindo redirecionamentos; `url` = endereço final. */
  baixar(url: string): Promise<Baixado>
}

export type VagaDaPagina = { cargo: string; empresa: string; descricao: string }

type CodigoErro = 'sem_login' | 'metodo' | 'entrada_invalida' | 'nao_suportado' | 'nao_encontrou'

const MENSAGENS: Record<CodigoErro, string> = {
  sem_login: 'Entre com sua conta para buscar a vaga.',
  metodo: 'Use POST.',
  entrada_invalida: 'Mande o link da vaga.',
  nao_suportado: 'Esse link não parece ser de uma vaga pública. Confira o endereço ou cole o texto da vaga.',
  nao_encontrou:
    'Não deu para ler a vaga nesse link (alguns sites bloqueiam ou pedem login). Abra a vaga, copie a descrição e cole no "Texto da vaga".',
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** Mesmo limite da entrada de `extrair-vaga`. */
const MAXIMO_TEXTO = 40_000
const MINIMO_DESCRICAO = 50
/** Página "genérica" com menos texto que isso é casca de site que só monta no navegador, ou tela de login. */
const MINIMO_GENERICO = 200
const MAXIMO_REDIRECIONAMENTOS = 5

function lerUrl(link: string): URL | null {
  try {
    const u = new URL(link.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null
  } catch {
    return null
  }
}

/**
 * Endereço que a função pode abrir: http(s), porta padrão, sem usuário/senha, com nome público
 * (nada de IP escrito direto, localhost, nome sem ponto, .local/.internal).
 */
export function enderecoPermitido(link: string): boolean {
  const u = lerUrl(link)
  if (!u || u.username || u.password || u.port) return false
  const host = u.hostname.toLowerCase().replace(/\.$/, '')
  if (!host.includes('.') || host.startsWith('[')) return false
  if (/^[\d.]+$/.test(host)) return false // IPv4 (o URL já normaliza 2130706433, 0x7f000001…)
  return !/(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/.test(host)
}

/**
 * GET que segue redirecionamentos um a um, checando cada endereço com `enderecoPermitido`.
 * `requisitar` deve fazer o pedido SEM seguir redirecionamentos (redirect: 'manual').
 */
export async function baixarSeguro(
  requisitar: (url: string) => Promise<Response>,
  url: string,
  maximoBytes: number,
): Promise<Baixado> {
  let atual = url
  for (let saltos = 0; ; saltos++) {
    if (!enderecoPermitido(atual)) throw new Error('endereco_bloqueado')
    const r = await requisitar(atual)
    const destino = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null
    if (destino) {
      await r.body?.cancel()
      if (saltos >= MAXIMO_REDIRECIONAMENTOS) throw new Error('muitos redirecionamentos')
      atual = new URL(destino, atual).href
      continue
    }
    return { status: r.status, url: atual, html: (await r.text()).slice(0, maximoBytes) }
  }
}

const ehLinkedIn = (u: URL) => u.hostname === 'linkedin.com' || u.hostname.endsWith('.linkedin.com')
const ehLinkCurto = (u: URL) => u.hostname === 'lnkd.in'

/** Número da vaga num link do LinkedIn; null se não for vaga do LinkedIn. */
export function idVagaLinkedIn(link: string): string | null {
  const u = lerUrl(link)
  if (!u || !ehLinkedIn(u)) return null
  const doParametro = u.searchParams.get('currentJobId')
  if (doParametro && /^\d+$/.test(doParametro)) return doParametro
  const m = /\/jobs\/view\/(?:[^/]*?-)?(\d+)\/?$/.exec(u.pathname)
  return m ? m[1] : null
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodificar(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteira, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : inteira
    }
    return ENTIDADES[e.toLowerCase()] ?? inteira
  })
}

const QUEBRA = '\uE000' // marcador interno de quebra "de bloco"

/** HTML da descrição → texto puro (listas viram "- item"; <br> vira quebra de linha). */
export function htmlParaTexto(html: string): string {
  const marcado = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, `${QUEBRA}- `)
    .replace(/<\/?(p|div|ul|ol|li|h[1-6]|section|article)[^>]*>/gi, QUEBRA)
    .replace(/<[^>]+>/g, '')
  return decodificar(marcado)
    .replace(/[ \t]*\uE000[\s\uE000]*/g, (m) => ((m.match(/\n/g)?.length ?? 0) >= 2 ? '\n\n' : '\n'))
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

type JsonLd = { '@type'?: unknown; '@graph'?: unknown; title?: unknown; description?: unknown; hiringOrganization?: unknown }

function vagaDoJsonLd(html: string): VagaDaPagina | null {
  const scripts = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
  for (const [, conteudo] of scripts) {
    let dados: unknown
    try {
      dados = JSON.parse(conteudo)
    } catch {
      continue
    }
    const candidatos: JsonLd[] = (Array.isArray(dados) ? dados : [dados, ...((dados as JsonLd)?.['@graph'] as JsonLd[] ?? [])])
      .filter((x): x is JsonLd => typeof x === 'object' && x !== null)
    const ehVaga = (t: unknown) => t === 'JobPosting' || (Array.isArray(t) && t.includes('JobPosting'))
    const vaga = candidatos.find((x) => ehVaga(x['@type']))
    if (!vaga || typeof vaga.description !== 'string') continue
    const empresa = (vaga.hiringOrganization as { name?: unknown } | undefined)?.name
    return {
      cargo: typeof vaga.title === 'string' ? decodificar(vaga.title).trim() : '',
      empresa: typeof empresa === 'string' ? decodificar(empresa).trim() : '',
      descricao: htmlParaTexto(decodificar(vaga.description)),
    }
  }
  return null
}

/** Conteúdo de dentro da <div> cuja classe contém `classe` (respeita <div>s aninhadas). */
function conteudoDaDiv(html: string, classe: string): string | null {
  const abre = new RegExp(`<div[^>]*class="[^"]*${classe}[^"]*"[^>]*>`, 'i').exec(html)
  if (!abre) return null
  const inicio = abre.index + abre[0].length
  const tags = /<\/?div\b[^>]*>/gi
  tags.lastIndex = inicio
  let nivel = 1
  for (let t = tags.exec(html); t; t = tags.exec(html)) {
    nivel += t[0][1] === '/' ? -1 : 1
    if (nivel === 0) return html.slice(inicio, t.index)
  }
  return html.slice(inicio)
}

function textoDaClasse(html: string, classe: string, tag: string): string {
  const m = new RegExp(`<(${tag})[^>]*class="[^"]*${classe}[^"]*"[^>]*>([\\s\\S]*?)</\\1>`, 'i').exec(html)
  return m ? htmlParaTexto(m[2]).replace(/\s+/g, ' ') : ''
}

/** Cargo, empresa e descrição da página da vaga; null se a página não tem a descrição. */
export function lerPaginaVaga(html: string): VagaDaPagina | null {
  const doJson = vagaDoJsonLd(html)
  if (doJson && doJson.descricao.length >= MINIMO_DESCRICAO) return doJson

  const bloco = conteudoDaDiv(html, 'show-more-less-html__markup') ?? conteudoDaDiv(html, 'description__text')
  if (!bloco) return null
  const descricao = htmlParaTexto(bloco)
  if (descricao.length < MINIMO_DESCRICAO) return null
  return {
    cargo: textoDaClasse(html, 'top-card-layout__title', 'h1|h2|h3'),
    empresa: textoDaClasse(html, 'topcard__org-name-link', 'a'),
    descricao,
  }
}

/** Conteúdo de uma <meta property|name="…" content="…"> (em qualquer ordem dos atributos). */
function meta(html: string, nome: string): string {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!new RegExp(`(property|name)=["']${nome}["']`, 'i').test(tag)) continue
    const conteudo = /content=["']([^"']*)["']/i.exec(tag)?.[1]
    if (conteudo) return decodificar(conteudo).trim()
  }
  return ''
}

const SEM_CONTEUDO = /<(script|style|noscript|svg|template|iframe|nav|footer|aside|form|button|select)\b[\s\S]*?<\/\1>/gi

/**
 * Vaga de um site qualquer: JSON-LD `JobPosting` se houver; senão, o texto principal da página
 * (<main>, <article> ou <body>, sem menu/rodapé) e o cargo do <h1>, og:title ou <title>.
 */
export function lerPaginaGenerica(html: string): VagaDaPagina | null {
  const doJson = vagaDoJsonLd(html)
  if (doJson && doJson.descricao.length >= MINIMO_DESCRICAO) return doJson

  const semCodigo = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
  const dentro = (tag: string) => new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*)</${tag}>`, 'i').exec(semCodigo)?.[1]
  const principal = dentro('main') ?? dentro('article')
  const regiao = principal ?? (dentro('body') ?? semCodigo).replace(/<header\b[\s\S]*?<\/header>/gi, '')
  const descricao = htmlParaTexto(regiao.replace(SEM_CONTEUDO, ''))
  if (descricao.length < MINIMO_GENERICO) return null

  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(regiao)?.[1]
  const titulo = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(semCodigo)?.[1]
  const cargo = [h1 && htmlParaTexto(h1), meta(semCodigo, 'og:title'), titulo && htmlParaTexto(titulo)]
    .map((x) => (x ?? '').replace(/\s+/g, ' ').trim())
    .find(Boolean) ?? ''
  return { cargo, empresa: '', descricao }
}

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

const erro = (status: number, codigo: CodigoErro) => responder(status, { erro: codigo, mensagem: MENSAGENS[codigo] })

/** Tenta a página pública "de convidado" e depois a página normal da vaga. */
async function buscarPagina(deps: DependenciasBuscarVaga, id: string): Promise<VagaDaPagina | null> {
  const enderecos = [
    `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${id}`,
    `https://www.linkedin.com/jobs/view/${id}/`,
  ]
  for (const endereco of enderecos) {
    try {
      const r = await deps.baixar(endereco)
      if (r.status !== 200) {
        console.error(JSON.stringify({ buscarVaga: endereco, status: r.status }))
        continue
      }
      const vaga = lerPaginaVaga(r.html)
      if (vaga) return vaga
      console.error(JSON.stringify({ buscarVaga: endereco, semDescricao: true }))
    } catch (e) {
      console.error(JSON.stringify({ buscarVaga: endereco, erro: String(e) }))
    }
  }
  return null
}

async function buscarPaginaGenerica(deps: DependenciasBuscarVaga, endereco: string): Promise<VagaDaPagina | null> {
  try {
    const r = await deps.baixar(endereco)
    if (r.status !== 200) {
      console.error(JSON.stringify({ buscarVaga: new URL(endereco).hostname, status: r.status }))
      return null
    }
    const vaga = lerPaginaGenerica(r.html)
    if (!vaga) console.error(JSON.stringify({ buscarVaga: new URL(endereco).hostname, semDescricao: true }))
    return vaga
  } catch (e) {
    console.error(JSON.stringify({ buscarVaga: new URL(endereco).hostname, erro: String(e) }))
    return null
  }
}

export function criarHandlerBuscarVaga(deps: DependenciasBuscarVaga) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    if (req.method !== 'POST') return erro(405, 'metodo')

    const userId = await deps.autenticar(req).catch(() => null)
    if (!userId) return erro(401, 'sem_login')

    let link: unknown
    try {
      link = ((await req.json()) as { link?: unknown })?.link
    } catch {
      return erro(400, 'entrada_invalida')
    }
    if (typeof link !== 'string' || link.length > 2_000) return erro(400, 'entrada_invalida')

    const u = lerUrl(link)
    if (!u || !enderecoPermitido(link)) return erro(400, 'nao_suportado')

    let vaga: VagaDaPagina | null
    let linkFinal = u.toString()
    if (ehLinkedIn(u) || ehLinkCurto(u)) {
      let id = idVagaLinkedIn(link)
      if (!id && ehLinkCurto(u)) {
        // Link curto: segue o redirecionamento só para descobrir o endereço final.
        const final = await deps.baixar(u.toString()).catch(() => null)
        if (!final) return erro(502, 'nao_encontrou')
        id = idVagaLinkedIn(final.url)
      }
      if (!id) return erro(400, 'nao_suportado')
      vaga = await buscarPagina(deps, id)
      linkFinal = `https://www.linkedin.com/jobs/view/${id}/`
    } else {
      vaga = await buscarPaginaGenerica(deps, linkFinal)
    }
    if (!vaga) return erro(502, 'nao_encontrou')

    const texto = [vaga.cargo, vaga.empresa].filter(Boolean).join('\n') + `\n\n${vaga.descricao}`
    return responder(200, {
      resultado: {
        cargo: vaga.cargo,
        empresa: vaga.empresa,
        texto: texto.trim().slice(0, MAXIMO_TEXTO),
        link: linkFinal,
      },
    })
  }
}
