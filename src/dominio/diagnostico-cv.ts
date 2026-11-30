/**
 * Diagnóstico do CV base sem vaga (spec 0002). Código determinístico: mesmo CV → mesmos achados.
 * A IA usa estes achados como pista; a tela mostra todos, agrupados por seção.
 */
import type { Severidade } from './nota-regras'
import { normalizar } from './texto'
import type { AlvoSugestao, Cv, SecaoCv } from './tipos'

export type AchadoCv = { secao: SecaoCv; severidade: Severidade; mensagem: string; alvo?: AlvoSugestao }

/** Começos que descrevem tarefa em vez de resultado (comparados sem acento e em minúsculas). */
const COMECOS_FRACOS = [
  'fui responsavel por',
  'responsavel por',
  'responsavel pela',
  'responsavel pelo',
  'auxiliei',
  'auxilio',
  'auxiliar',
  'participei',
  'participacao',
  'atuei',
  'ajudei',
  'atividades',
  'tarefas',
]

const palavras = (t: string) => t.trim().split(/\s+/).filter(Boolean)
const temNumero = (t: string) => /\d/.test(t)

function comecoFraco(bullet: string): string | null {
  const norm = normalizar(bullet.trim())
  const achado = COMECOS_FRACOS.find((c) => norm === c || norm.startsWith(`${c} `))
  return achado ? palavras(bullet).slice(0, palavras(achado).length).join(' ') : null
}

export function diagnosticarCv(cv: Cv): AchadoCv[] {
  const r: AchadoCv[] = []
  const c = cv.contato

  if (!c.email.trim()) r.push({ secao: 'contato', severidade: 'alta', mensagem: 'Falta e-mail no contato.' })
  if (!c.telefone.trim()) r.push({ secao: 'contato', severidade: 'media', mensagem: 'Falta telefone no contato.' })
  if (!c.local.trim()) r.push({ secao: 'contato', severidade: 'baixa', mensagem: 'Falta a cidade no contato.' })
  if (!c.linkedin?.trim()) r.push({ secao: 'contato', severidade: 'baixa', mensagem: 'Falta o link do LinkedIn.' })

  const nResumo = palavras(cv.resumo).length
  const resumo = { tipo: 'resumo' } as const
  if (nResumo === 0)
    r.push({ secao: 'resumo', severidade: 'alta', alvo: resumo, mensagem: 'Sem resumo: é a primeira coisa que o recrutador lê.' })
  else if (nResumo < 25)
    r.push({ secao: 'resumo', severidade: 'media', alvo: resumo, mensagem: `Resumo curto (${nResumo} palavras): tente 2–4 frases.` })
  else if (nResumo > 90)
    r.push({ secao: 'resumo', severidade: 'baixa', alvo: resumo, mensagem: `Resumo longo (${nResumo} palavras): tente até 90.` })

  cv.experiencias.forEach((e, i) => {
    const nome = [e.cargo, e.empresa].filter(Boolean).join(' — ')
    if (e.bullets.length === 0)
      r.push({ secao: 'experiencia', severidade: 'alta', mensagem: `${nome}: sem conquistas (bullets). Conte o que você fez e o resultado.` })
    if (e.bullets.length > 6)
      r.push({ secao: 'experiencia', severidade: 'baixa', mensagem: `${nome}: ${e.bullets.length} bullets; até 6 deixa mais fácil de ler.` })
    e.bullets.forEach((b, j) => {
      const alvo = { tipo: 'bullet', experiencia: i, bullet: j } as const
      const fraco = comecoFraco(b)
      if (fraco)
        r.push({
          secao: 'experiencia',
          severidade: 'media',
          alvo,
          mensagem: `Começa de forma fraca ("${fraco}"): prefira um verbo de ação (ex.: "Criei", "Reduzi").`,
        })
      if (!temNumero(b))
        r.push({ secao: 'experiencia', severidade: 'media', alvo, mensagem: 'Sem número: dá para medir (quantidade, %, tempo)?' })
      const n = palavras(b).length
      if (n > 35) r.push({ secao: 'experiencia', severidade: 'baixa', alvo, mensagem: `Frase longa (${n} palavras): tente até 35.` })
    })
  })

  if (cv.formacao.length === 0)
    r.push({ secao: 'formacao', severidade: 'media', mensagem: 'Sem formação: inclua curso, instituição e conclusão.' })

  const nHab = cv.habilidades.filter((h) => h.trim()).length
  const hab = { tipo: 'habilidades' } as const
  if (nHab < 5)
    r.push({ secao: 'habilidades', severidade: 'media', alvo: hab, mensagem: `Poucas habilidades (${nHab}): o ATS procura termos aqui.` })
  else if (nHab > 25)
    r.push({ secao: 'habilidades', severidade: 'baixa', alvo: hab, mensagem: `Muitas habilidades (${nHab}): deixe as mais fortes.` })

  return r
}
