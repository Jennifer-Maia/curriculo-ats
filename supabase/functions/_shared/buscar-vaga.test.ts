import { describe, expect, it, vi } from 'vitest'
import {
  baixarSeguro,
  criarHandlerBuscarVaga,
  enderecoPermitido,
  htmlParaTexto,
  idVagaLinkedIn,
  lerPaginaGenerica,
  lerPaginaVaga,
  type DependenciasBuscarVaga,
} from './buscar-vaga.ts'

describe('enderecoPermitido', () => {
  it.each([
    'https://www.linkedin.com/jobs/view/1',
    'https://ancoraconsorcios.vagas.solides.com.br/vaga/967052',
    'https://job-boards.greenhouse.io/stone/jobs/7997077003',
    'http://www.vagas.com.br/vagas/v2846296/operador',
    'https://exemplo.com:443/vaga',
  ])('aceita %s', (link) => {
    expect(enderecoPermitido(link)).toBe(true)
  })

  it.each([
    'não é link',
    'ftp://site.com/vaga',
    'javascript:alert(1)',
    'http://localhost/vaga',
    'http://app.localhost/vaga',
    'http://intranet/vaga',
    'http://servidor.local/vaga',
    'http://metadata.google.internal/computeMetadata',
    'http://127.0.0.1/vaga',
    'http://169.254.169.254/latest/meta-data',
    'http://10.0.0.5/vaga',
    'http://[::1]/vaga',
    'http://2130706433/vaga',
    'http://0x7f000001/vaga',
    'https://site.com:8080/vaga',
    'https://usuario:senha@site.com/vaga',
  ])('recusa %s', (link) => {
    expect(enderecoPermitido(link)).toBe(false)
  })
})

describe('baixarSeguro', () => {
  const html = '<html>ok</html>'

  it('baixa e devolve status, endereço final e html (cortado no máximo)', async () => {
    const requisitar = vi.fn().mockResolvedValue(new Response(html, { status: 200 }))
    expect(await baixarSeguro(requisitar, 'https://site.com/vaga', 8)).toEqual({
      status: 200,
      url: 'https://site.com/vaga',
      html: '<html>ok',
    })
    expect(requisitar).toHaveBeenCalledWith('https://site.com/vaga')
  })

  it('segue redirecionamentos (inclusive relativos) checando cada endereço', async () => {
    const requisitar = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: 'https://b.com/x' } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: '/vaga/9' } }))
      .mockResolvedValueOnce(new Response(html, { status: 200 }))
    const r = await baixarSeguro(requisitar, 'https://a.com/', 1000)
    expect(requisitar).toHaveBeenNthCalledWith(3, 'https://b.com/vaga/9')
    expect(r.url).toBe('https://b.com/vaga/9')
  })

  it('recusa redirecionamento para endereço interno, sem acessar', async () => {
    const requisitar = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: 'http://169.254.169.254/' } }))
    await expect(baixarSeguro(requisitar, 'https://a.com/', 1000)).rejects.toThrow('endereco_bloqueado')
    expect(requisitar).toHaveBeenCalledTimes(1)
  })

  it('recusa endereço inicial inseguro e para depois de 5 redirecionamentos', async () => {
    const requisitar = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://a.com/' } }))
    await expect(baixarSeguro(requisitar, 'http://localhost/', 1000)).rejects.toThrow('endereco_bloqueado')
    expect(requisitar).not.toHaveBeenCalled()
    await expect(baixarSeguro(requisitar, 'https://a.com/', 1000)).rejects.toThrow('redirecionamentos')
    expect(requisitar).toHaveBeenCalledTimes(6)
  })
})

describe('idVagaLinkedIn', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/4123456789/', '4123456789'],
    ['https://www.linkedin.com/jobs/view/4123456789/?trk=share&refId=abc', '4123456789'],
    ['https://br.linkedin.com/jobs/view/engenheiro-de-dados-na-empresa-x-4123456789', '4123456789'],
    ['https://www.linkedin.com/comm/jobs/view/4123456789', '4123456789'],
    ['https://www.linkedin.com/jobs/collections/recommended/?currentJobId=4123456789', '4123456789'],
    ['https://linkedin.com/jobs/search/?keywords=dados&currentJobId=4123456789&geoId=1', '4123456789'],
  ])('%s → %s', (link, id) => {
    expect(idVagaLinkedIn(link)).toBe(id)
  })

  it.each([
    'https://www.gupy.io/vagas/4123456789',
    'https://linkedin.com.golpe.io/jobs/view/4123456789',
    'https://www.linkedin.com/in/fulana',
    'não é link',
  ])('recusa %s', (link) => {
    expect(idVagaLinkedIn(link)).toBeNull()
  })
})

describe('htmlParaTexto', () => {
  it('vira texto puro: quebras, listas e entidades', () => {
    const html =
      '<strong>Sobre a vaga</strong><br><br>Buscamos pessoa &amp; time.<p>Requisitos:</p><ul><li>SQL</li><li>Python&nbsp;3</li></ul><p>Valores: &quot;respeito&quot; &#233; &#xE7;</p>'
    expect(htmlParaTexto(html)).toBe(
      'Sobre a vaga\n\nBuscamos pessoa & time.\nRequisitos:\n- SQL\n- Python 3\nValores: "respeito" é ç',
    )
  })
})

const DESCRICAO_LONGA =
  'Buscamos Engenheira de Dados para construir pipelines em Spark e Airflow, modelar dados no ' +
  'Databricks e garantir qualidade com testes automatizados. Trabalho em time multidisciplinar.'

const paginaGuest = `<section class="top-card-layout container-lined overflow-hidden babybear:rounded-[0px]">
  <h2 class="top-card-layout__title font-sans text-lg">Engenheiro de Dados Pleno</h2>
  <a href="https://br.linkedin.com/company/empresa-x" class="topcard__org-name-link topcard__flavor--black-link">
            Empresa X
          </a>
</section>
<div class="show-more-less-html__markup show-more-less-html__markup--clamp-after-5 relative overflow-hidden">
  <p>${DESCRICAO_LONGA}</p><ul><li>SQL</li><li>Python</li></ul>
</div>
<button class="show-more-less-html__button">Exibir mais</button>`

const paginaJsonLd = `<html><head>
<script type="application/ld+json">{"@context":"http://schema.org","@type":"JobPosting","title":"Analista de Dados","description":"&lt;p&gt;${DESCRICAO_LONGA}&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Power BI&lt;/li&gt;&lt;/ul&gt;","hiringOrganization":{"@type":"Organization","name":"Empresa Y"}}</script>
</head><body></body></html>`

describe('lerPaginaVaga', () => {
  it('lê do JSON-LD (JobPosting) quando houver', () => {
    expect(lerPaginaVaga(paginaJsonLd)).toEqual({
      cargo: 'Analista de Dados',
      empresa: 'Empresa Y',
      descricao: `${DESCRICAO_LONGA}\n- Power BI`,
    })
  })

  it('senão, lê do bloco da descrição da página pública', () => {
    expect(lerPaginaVaga(paginaGuest)).toEqual({
      cargo: 'Engenheiro de Dados Pleno',
      empresa: 'Empresa X',
      descricao: `${DESCRICAO_LONGA}\n- SQL\n- Python`,
    })
  })

  it('página sem descrição (ex.: tela de login) → null', () => {
    expect(lerPaginaVaga('<html><body><h1>Entre no LinkedIn</h1></body></html>')).toBeNull()
  })
})

describe('lerPaginaGenerica', () => {
  it('usa o JSON-LD (JobPosting) quando houver, mesmo dentro de @graph', () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebSite"},{"@type":"JobPosting","title":"Analista de FP&amp;A","description":"<p>${DESCRICAO_LONGA}</p>","hiringOrganization":{"name":"Âncora"}}]}</script>`
    expect(lerPaginaGenerica(html)).toEqual({ cargo: 'Analista de FP&A', empresa: 'Âncora', descricao: DESCRICAO_LONGA })
  })

  it('sem JSON-LD: cargo do <h1> e descrição do texto principal, sem menu, cabeçalho e rodapé', () => {
    const html = `<html><head><title>Job Application for Engenheira de Dados at Stone</title>
      <meta property="og:title" content="Engenheira de Dados | SP"/></head>
      <body><header><nav><a href="/">Início</a><a href="/vagas">Vagas</a></nav></header>
      <main><h1 class="titulo">Engenheira de Dados</h1><p>${DESCRICAO_LONGA}</p>
      <ul><li>SQL</li><li>Spark</li></ul><button>Candidatar-se</button><form><input name="nome"></form></main>
      <footer>© 2026 Todos os direitos reservados</footer><script>var x = 1</script></body></html>`
    expect(lerPaginaGenerica(html)).toEqual({
      cargo: 'Engenheira de Dados',
      empresa: '',
      descricao: `Engenheira de Dados\n${DESCRICAO_LONGA}\n- SQL\n- Spark`,
    })
  })

  it('sem <h1>: cargo do og:title; sem <main>: usa o <body>', () => {
    const html = `<html><head><meta property="og:title" content="Vaga de Analista BI" /><title>Site</title></head>
      <body><div><p>${DESCRICAO_LONGA}</p><p>${DESCRICAO_LONGA}</p></div></body></html>`
    const vaga = lerPaginaGenerica(html)
    expect(vaga?.cargo).toBe('Vaga de Analista BI')
    expect(vaga?.descricao).toBe(`${DESCRICAO_LONGA}\n${DESCRICAO_LONGA}`)
  })

  it('página quase vazia (site que só monta no navegador ou pede login) → null', () => {
    expect(lerPaginaGenerica('<html><head><title>Vaga</title></head><body><div id="root"></div></body></html>')).toBeNull()
    expect(lerPaginaGenerica('<html><body><h1>Entre na sua conta</h1><p>Faça login para continuar.</p></body></html>')).toBeNull()
  })
})

function deps(extra: Partial<DependenciasBuscarVaga> = {}): DependenciasBuscarVaga {
  return {
    autenticar: vi.fn().mockResolvedValue('u-1'),
    baixar: vi.fn().mockResolvedValue({ status: 200, url: 'https://www.linkedin.com/x', html: paginaGuest }),
    ...extra,
  }
}

function pedido(corpo: unknown, metodo = 'POST') {
  return new Request('https://x.supabase.co/functions/v1/buscar-vaga', {
    method: metodo,
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: metodo === 'POST' ? JSON.stringify(corpo) : undefined,
  })
}

async function json(r: Response) {
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> }
}

describe('handler buscar-vaga', () => {
  it('responde ao preflight de CORS', async () => {
    const r = await criarHandlerBuscarVaga(deps())(pedido(null, 'OPTIONS'))
    expect(r.status).toBe(204)
  })

  it('sem login → 401 e não baixa nada', async () => {
    const d = deps({ autenticar: vi.fn().mockResolvedValue(null) })
    const r = await json(await criarHandlerBuscarVaga(d)(pedido({ link: 'https://www.linkedin.com/jobs/view/1' })))
    expect(r.status).toBe(401)
    expect(r.corpo.erro).toBe('sem_login')
    expect(d.baixar).not.toHaveBeenCalled()
  })

  it('link inseguro ou inválido → 400 nao_suportado, sem baixar', async () => {
    for (const link of ['http://169.254.169.254/latest', 'http://localhost:3000/', 'não é link']) {
      const d = deps()
      const r = await json(await criarHandlerBuscarVaga(d)(pedido({ link })))
      expect(r.status).toBe(400)
      expect(r.corpo.erro).toBe('nao_suportado')
      expect(d.baixar).not.toHaveBeenCalled()
    }
  })

  it('link de outro site: baixa a página e devolve cargo, empresa, texto e o link', async () => {
    const link = 'https://empresa.vagas.solides.com.br/vaga/967052?applicationSource=x'
    const baixar = vi.fn().mockResolvedValue({ status: 200, url: link, html: paginaJsonLd })
    const r = await json(await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: ` ${link} ` })))
    expect(baixar).toHaveBeenCalledWith(link)
    expect(r).toEqual({
      status: 200,
      corpo: {
        resultado: {
          cargo: 'Analista de Dados',
          empresa: 'Empresa Y',
          texto: `Analista de Dados\nEmpresa Y\n\n${DESCRICAO_LONGA}\n- Power BI`,
          link,
        },
      },
    })
  })

  it('outro site sem descrição legível ou com erro → 502 nao_encontrou com o caminho de colar', async () => {
    for (const resposta of [
      { status: 200, url: 'https://a.com/v', html: '<div id="root"></div>' },
      { status: 403, url: 'https://a.com/v', html: '' },
    ]) {
      const baixar = vi.fn().mockResolvedValue(resposta)
      const r = await json(await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: 'https://a.com/v' })))
      expect(r.status).toBe(502)
      expect(r.corpo).toEqual({ erro: 'nao_encontrou', mensagem: expect.stringContaining('cole') })
    }
  })

  it('busca a página pública da vaga e devolve texto, cargo, empresa e link limpo', async () => {
    const d = deps()
    const r = await json(
      await criarHandlerBuscarVaga(d)(pedido({ link: 'https://www.linkedin.com/jobs/view/4123456789/?trk=x' })),
    )
    expect(d.baixar).toHaveBeenCalledWith('https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/4123456789')
    expect(r).toEqual({
      status: 200,
      corpo: {
        resultado: {
          cargo: 'Engenheiro de Dados Pleno',
          empresa: 'Empresa X',
          texto: `Engenheiro de Dados Pleno\nEmpresa X\n\n${DESCRICAO_LONGA}\n- SQL\n- Python`,
          link: 'https://www.linkedin.com/jobs/view/4123456789/',
        },
      },
    })
  })

  it('se a página pública falhar, tenta a página normal da vaga', async () => {
    const baixar = vi
      .fn()
      .mockResolvedValueOnce({ status: 429, url: '', html: '' })
      .mockResolvedValueOnce({ status: 200, url: '', html: paginaJsonLd })
    const r = await json(
      await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: 'https://www.linkedin.com/jobs/view/42' })),
    )
    expect(baixar).toHaveBeenLastCalledWith('https://www.linkedin.com/jobs/view/42/')
    expect(r.status).toBe(200)
    expect((r.corpo.resultado as { cargo: string }).cargo).toBe('Analista de Dados')
  })

  it('segue link curto lnkd.in até a vaga', async () => {
    const baixar = vi
      .fn()
      .mockResolvedValueOnce({ status: 200, url: 'https://www.linkedin.com/jobs/view/777/?trk=x', html: '' })
      .mockResolvedValueOnce({ status: 200, url: '', html: paginaGuest })
    const r = await json(await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: 'https://lnkd.in/abc123' })))
    expect(baixar).toHaveBeenNthCalledWith(1, 'https://lnkd.in/abc123')
    expect(baixar).toHaveBeenNthCalledWith(2, 'https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/777')
    expect(r.status).toBe(200)
  })

  it('LinkedIn bloqueou ou não achou a descrição → 502 nao_encontrou', async () => {
    const baixar = vi.fn().mockResolvedValue({ status: 999, url: '', html: '' })
    const r = await json(
      await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: 'https://www.linkedin.com/jobs/view/42' })),
    )
    expect(r.status).toBe(502)
    expect(r.corpo.erro).toBe('nao_encontrou')
  })

  it('erro de rede ao baixar → 502 nao_encontrou', async () => {
    const baixar = vi.fn().mockRejectedValue(new TypeError('fetch failed'))
    const r = await json(
      await criarHandlerBuscarVaga(deps({ baixar }))(pedido({ link: 'https://www.linkedin.com/jobs/view/42' })),
    )
    expect(r.corpo.erro).toBe('nao_encontrou')
  })
})
