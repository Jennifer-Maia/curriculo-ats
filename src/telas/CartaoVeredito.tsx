import { vereditoCandidatura } from '../dominio/candidatar'

type Props = { nota: number; obrigatoriosEmFalta: number; totalObrigatorios: number }

/** "Vale a pena se candidatar?" (spec 0014). */
export default function CartaoVeredito({ nota, obrigatoriosEmFalta, totalObrigatorios }: Props) {
  const v = vereditoCandidatura(nota, obrigatoriosEmFalta, totalObrigatorios)
  return (
    <section className={`veredito veredito-${v.nivel}`} aria-label="Vale a pena se candidatar?">
      <p className="veredito-titulo">{v.titulo}</p>
      <p className="veredito-texto">{v.texto}</p>
    </section>
  )
}
