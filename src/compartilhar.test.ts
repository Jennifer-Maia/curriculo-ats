import { afterEach, describe, expect, it } from 'vitest'
import { lerCompartilhamento, pegarCompartilhamentoPendente } from './compartilhar'

const params = (o: Record<string, string>) => new URLSearchParams(o)

describe('lerCompartilhamento', () => {
  it('sem nada compartilhado devolve null', () => {
    expect(lerCompartilhamento(params({}))).toBeNull()
    expect(lerCompartilhamento(params({ code: 'abc' }))).toBeNull()
  })

  it('LinkedIn: só o link dentro do texto → link separado, texto vazio (pede para colar)', () => {
    const r = lerCompartilhamento(
      params({ text: 'Confira esta vaga na Empresa Y: https://www.linkedin.com/jobs/view/123456/' }),
    )
    expect(r).toEqual({ texto: '', link: 'https://www.linkedin.com/jobs/view/123456/', soLink: true })
  })

  it('link no campo url e descrição completa no texto', () => {
    const descricao = 'Engenheira de Dados Pleno. Requisitos: Python, SQL, Spark, dbt e Airflow. Modelo híbrido em Curitiba.'.repeat(3)
    const r = lerCompartilhamento(params({ title: 'Vaga', text: descricao, url: 'https://ex.com/vaga/1' }))
    expect(r).toEqual({ texto: `Vaga\n${descricao}`, link: 'https://ex.com/vaga/1', soLink: false })
  })

  it('texto completo sem link', () => {
    const descricao = 'Analista de dados. '.repeat(20).trim()
    expect(lerCompartilhamento(params({ text: descricao }))).toEqual({ texto: descricao, link: '', soLink: false })
  })

  it('título não se repete quando já está no texto', () => {
    const descricao = 'Vaga de Analista. ' + 'Requisitos: SQL. '.repeat(20)
    expect(lerCompartilhamento(params({ title: 'Vaga de Analista', text: descricao }))?.texto).toBe(descricao.trim())
  })
})

describe('pegarCompartilhamentoPendente', () => {
  afterEach(() => sessionStorage.clear())

  it('guarda o que veio na URL (sobrevive ao login) e limpa a URL', () => {
    window.history.replaceState(null, '', '/?text=' + encodeURIComponent('https://ex.com/v/1'))
    const r = pegarCompartilhamentoPendente()
    expect(r?.link).toBe('https://ex.com/v/1')
    expect(window.location.search).toBe('')
    // depois do login a página recarrega sem os parâmetros: ainda acha o pendente
    expect(pegarCompartilhamentoPendente()?.link).toBe('https://ex.com/v/1')
  })

  it('limpar descarta o pendente', () => {
    window.history.replaceState(null, '', '/?text=' + encodeURIComponent('https://ex.com/v/1'))
    pegarCompartilhamentoPendente()
    pegarCompartilhamentoPendente.limpar()
    expect(pegarCompartilhamentoPendente()).toBeNull()
  })
})
