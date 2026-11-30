import { useEffect, useState } from 'react'
import type { Autenticacao, Usuario } from './autenticacao'

export type EstadoSessao =
  | { tipo: 'carregando' }
  | { tipo: 'fora' }
  | { tipo: 'dentro'; usuario: Usuario }

function paraEstado(usuario: Usuario | null): EstadoSessao {
  return usuario ? { tipo: 'dentro', usuario } : { tipo: 'fora' }
}

/** Acompanha a sessão: começa carregando, depois segue as mudanças (entrar/sair). */
export function useSessao(auth: Autenticacao): EstadoSessao {
  const [estado, setEstado] = useState<EstadoSessao>({ tipo: 'carregando' })

  useEffect(() => {
    let ativo = true
    const parar = auth.aoMudar((u) => {
      if (ativo) setEstado(paraEstado(u))
    })
    auth
      .sessaoAtual()
      .then((u) => {
        if (ativo) setEstado((atual) => (atual.tipo === 'carregando' ? paraEstado(u) : atual))
      })
      .catch(() => {
        if (ativo) setEstado({ tipo: 'fora' })
      })
    return () => {
      ativo = false
      parar()
    }
  }, [auth])

  return estado
}
