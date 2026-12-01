import { describe, expect, it, vi } from 'vitest'
import {
  criarHandlerBuscarVaga,
  htmlParaTexto,
  idVagaLinkedIn,
  lerPaginaVaga,
  type DependenciasBuscarVaga,
} from './buscar-vaga.ts'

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

  it('link de outro site → 400 nao_suportado, sem baixar', async () => {
    const d = deps()
    const r = await json(await criarHandlerBuscarVaga(d)(pedido({ link: 'https://www.gupy.io/vagas/1' })))
    expect(r.status).toBe(400)
    expect(r.corpo).toEqual({ erro: 'nao_suportado', mensagem: expect.stringContaining('LinkedIn') })
    expect(d.baixar).not.toHaveBeenCalled()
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
