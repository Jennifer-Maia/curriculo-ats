/** Tema claro/escuro (spec 0016). "sistema" segue o aparelho (prefers-color-scheme). */
export type Tema = 'sistema' | 'claro' | 'escuro'

const CHAVE = 'tema'
const ORDEM: Tema[] = ['sistema', 'claro', 'escuro']

export function lerTema(): Tema {
  try {
    const salvo = localStorage.getItem(CHAVE)
    return ORDEM.includes(salvo as Tema) ? (salvo as Tema) : 'sistema'
  } catch {
    return 'sistema'
  }
}

export function salvarTema(t: Tema) {
  try {
    if (t === 'sistema') localStorage.removeItem(CHAVE)
    else localStorage.setItem(CHAVE, t)
  } catch {
    /* sem armazenamento (modo privado): vale só nesta visita */
  }
}

export function aplicarTema(t: Tema) {
  if (t === 'sistema') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = t
}

export const proximoTema = (t: Tema): Tema => ORDEM[(ORDEM.indexOf(t) + 1) % ORDEM.length]
