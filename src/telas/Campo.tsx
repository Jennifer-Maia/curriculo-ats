import { useId } from 'react'

/** Rótulo + caixa de texto (uma linha ou várias). */
export default function Campo(props: {
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  multilinha?: boolean
  dica?: string
  linhas?: number
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{props.rotulo}</label>
      {props.multilinha ? (
        <textarea id={id} value={props.valor} rows={props.linhas ?? 4} onChange={(e) => props.aoMudar(e.target.value)} />
      ) : (
        <input id={id} value={props.valor} placeholder={props.dica} onChange={(e) => props.aoMudar(e.target.value)} />
      )}
    </div>
  )
}
