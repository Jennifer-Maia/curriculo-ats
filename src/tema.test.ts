import { beforeEach, describe, expect, it } from 'vitest'
import { aplicarTema, lerTema, proximoTema, salvarTema } from './tema'

describe('tema (spec 0016)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.tema
  })

  it('sem nada salvo, segue o sistema', () => {
    expect(lerTema()).toBe('sistema')
  })

  it('salva e lê a escolha; valor estranho vira "sistema"', () => {
    salvarTema('escuro')
    expect(lerTema()).toBe('escuro')
    localStorage.setItem('tema', 'roxo')
    expect(lerTema()).toBe('sistema')
  })

  it('aplica no <html>: claro/escuro marcam, sistema tira a marca', () => {
    aplicarTema('claro')
    expect(document.documentElement.dataset.tema).toBe('claro')
    aplicarTema('sistema')
    expect(document.documentElement.dataset.tema).toBeUndefined()
  })

  it('o botão gira sistema → claro → escuro → sistema', () => {
    expect(proximoTema('sistema')).toBe('claro')
    expect(proximoTema('claro')).toBe('escuro')
    expect(proximoTema('escuro')).toBe('sistema')
  })
})
