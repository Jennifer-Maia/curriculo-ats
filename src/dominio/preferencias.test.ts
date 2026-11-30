import { describe, expect, it } from 'vitest'
import { aderencia, listaDeTexto, PREFERENCIAS_VAZIAS, type Preferencias } from './preferencias'

const prefs: Preferencias = {
  areasAlvo: ['Engenharia de Dados', 'Analytics'],
  modelos: ['remoto', 'hibrido'],
  salarioMin: 8000,
  salarioMax: null,
  locais: ['Curitiba'],
}

const vaga = (extra: Partial<{ cargo: string; modelo: 'remoto' | 'hibrido' | 'presencial' | null; texto: string }>) => ({
  cargo: 'Engenheira de Dados Pleno',
  modelo: 'remoto' as const,
  texto: '',
  ...extra,
})

describe('aderência às preferências', () => {
  it('tudo combina', () => {
    const r = aderencia(prefs, vaga({}))
    expect(r.itens).toEqual([
      { criterio: 'modelo', status: 'combina', detalhe: 'Remoto' },
      { criterio: 'area', status: 'combina', detalhe: 'Engenharia de Dados' },
    ])
    expect(r.combina).toBe(2)
    expect(r.total).toBe(2)
  })

  it('modelo fora do que quero não combina', () => {
    const r = aderencia(prefs, vaga({ modelo: 'presencial', texto: 'Presencial em São Paulo' }))
    expect(r.itens[0]).toEqual({ criterio: 'modelo', status: 'nao-combina', detalhe: 'Presencial' })
  })

  it('local só conta quando não é remoto; acha a cidade no texto da vaga', () => {
    const ok = aderencia(prefs, vaga({ modelo: 'hibrido', texto: 'Híbrido em Curitiba - PR' }))
    expect(ok.itens).toContainEqual({ criterio: 'local', status: 'combina', detalhe: 'Curitiba' })
    const longe = aderencia(prefs, vaga({ modelo: 'hibrido', texto: 'Híbrido em Recife' }))
    expect(longe.itens).toContainEqual({ criterio: 'local', status: 'nao-sei', detalhe: 'Não achei Curitiba no texto da vaga' })
  })

  it('área: acha no cargo ou no texto, sem ligar para acento e maiúscula', () => {
    const r = aderencia({ ...prefs, areasAlvo: ['analytics'] }, vaga({ cargo: 'Analista', texto: 'Time de ANALYTICS' }))
    expect(r.itens).toContainEqual({ criterio: 'area', status: 'combina', detalhe: 'analytics' })
    const nao = aderencia(prefs, vaga({ cargo: 'Desenvolvedora Front-end', texto: 'React' }))
    expect(nao.itens).toContainEqual({ criterio: 'area', status: 'nao-combina', detalhe: 'Fora de: Engenharia de Dados, Analytics' })
  })

  it('modelo desconhecido vira "não sei"; sem preferências, nada é avaliado', () => {
    expect(aderencia(prefs, vaga({ modelo: null })).itens[0]).toEqual({
      criterio: 'modelo',
      status: 'nao-sei',
      detalhe: 'A vaga não diz o modelo',
    })
    expect(aderencia(PREFERENCIAS_VAZIAS, vaga({})).total).toBe(0)
  })
})

describe('listaDeTexto', () => {
  it('separa por vírgula ou linha, sem vazios nem repetidos', () => {
    expect(listaDeTexto('Dados, Analytics\n dados ,, BI')).toEqual(['Dados', 'Analytics', 'BI'])
  })
})
