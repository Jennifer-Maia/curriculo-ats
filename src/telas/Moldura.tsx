import { useEffect, useState, type ReactNode } from 'react'
import { aplicarTema, lerTema, proximoTema, salvarTema, type Tema } from '../tema'

export type Destino = 'inicio' | 'sugeridas' | 'nova-vaga' | 'candidaturas' | 'cv-base'

type Props = {
  /** Nome da tela aberta (marca o atalho atual). */
  atual: string
  aoIr: (d: Destino) => void
  children: ReactNode
}

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const ICONES: Record<Destino, ReactNode> = {
  inicio: svg('M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),
  sugeridas: svg('M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z'),
  'nova-vaga': svg('M12 5v14M5 12h14'),
  candidaturas: svg('M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9'),
  'cv-base': svg('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6'),
}

const ATALHOS: { destino: Destino; rotulo: string; aria?: string }[] = [
  { destino: 'inicio', rotulo: 'Início' },
  { destino: 'sugeridas', rotulo: 'Sugeridas' },
  { destino: 'nova-vaga', rotulo: 'Adicionar', aria: 'Adicionar vaga' },
  { destino: 'candidaturas', rotulo: 'Candidaturas' },
  { destino: 'cv-base', rotulo: 'Meu CV' },
]

/** Telas que "pertencem" a um atalho. */
const DONO: Record<string, Destino> = { melhorar: 'cv-base' }

const NOME_TEMA: Record<Tema, string> = { sistema: 'seguir o sistema', claro: 'claro', escuro: 'escuro' }
const ICONE_TEMA: Record<Tema, ReactNode> = {
  sistema: svg('M4 5h16v11H4zM8 20h8M12 16v4'),
  claro: svg('M12 4V2M12 22v-2M4.9 4.9 3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'),
  escuro: svg('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'),
}

/** Barra do topo (marca + tema) e navegação: embaixo no celular, no topo no computador (spec 0016). */
export default function Moldura({ atual, aoIr, children }: Props) {
  const [tema, setTema] = useState<Tema>(lerTema)
  useEffect(() => aplicarTema(tema), [tema])
  const marcado = DONO[atual] ?? atual

  function trocarTema() {
    const t = proximoTema(tema)
    salvarTema(t)
    setTema(t)
  }

  return (
    <div className="moldura">
      <header className="barra-topo">
        <button type="button" className="marca" onClick={() => aoIr('inicio')} aria-label="Currículo ATS — ir para o início">
          <span className="marca-ponto" aria-hidden="true" />
          Currículo ATS
        </button>
        <nav className="navegacao" aria-label="Navegação principal">
          {ATALHOS.map((a) => (
            <button
              key={a.destino}
              type="button"
              className={`nav-item${a.destino === 'nova-vaga' ? ' nav-adicionar' : ''}`}
              aria-current={marcado === a.destino ? 'page' : undefined}
              aria-label={a.aria}
              onClick={() => aoIr(a.destino)}
            >
              {ICONES[a.destino]}
              <span>{a.rotulo}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="botao-tema"
          onClick={trocarTema}
          aria-label={`Tema: ${NOME_TEMA[tema]}. Tocar para trocar`}
          title={`Tema: ${NOME_TEMA[tema]}`}
        >
          {ICONE_TEMA[tema]}
        </button>
      </header>
      {children}
    </div>
  )
}
