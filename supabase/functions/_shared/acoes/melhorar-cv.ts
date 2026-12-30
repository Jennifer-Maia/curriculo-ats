import { z } from 'zod'
import type { Acao } from '../acoes.ts'
import { esquemaCv } from './extrair-cv.ts'
import { linhasExtras } from './texto-cv.ts'
import { REGRA_NIVEL, REGRA_RESUMO } from './regras.ts'

type CvEntrada = z.infer<typeof esquemaCv>

const linhasDoCv = (cv: CvEntrada) => [
  `Resumo: ${cv.resumo || '(vazio)'}`,
  ...cv.experiencias.flatMap((e, i) => [
    `Experiência ${i}: ${e.cargo} — ${e.empresa} (${e.inicio} a ${e.fim ?? 'atual'})`,
    ...e.bullets.map((b, j) => `  [exp ${i}, bullet ${j}] ${b}`),
  ]),
  `Habilidades: ${cv.habilidades.join(', ') || '(vazio)'}`,
  `Formação: ${cv.formacao.map((f) => `${f.curso} — ${f.instituicao}`).join('; ') || '(vazio)'}`,
  ...linhasExtras(cv),
]

// ---------------------------------------------------------------- melhorar-cv

const entradaMelhorar = z.object({
  cv: esquemaCv,
  /** Achados do diagnóstico do app (código), como pista. */
  achados: z.array(z.string()).max(60),
})

const saidaMelhorar = z.object({
  itens: z
    .array(
      z.object({
        tipo: z.enum(['resumo', 'bullet', 'habilidades']),
        experiencia: z.number().int(),
        bullet: z.number().int(),
        problema: z.string(),
        depois: z.string(),
        pergunta: z.string(),
      }),
    )
    .max(12),
})

const SISTEMA_MELHORAR = `Você revisa um currículo (CV) em português, sem vaga específica, para deixá-lo mais claro e forte.
Proponha até 12 melhorias, uma por item (cada item no máximo uma vez):
- tipo "resumo": reescreva o resumo.
- tipo "bullet": reescreva UMA conquista, indicando "experiencia" e "bullet" pelos números [exp N, bullet M].
  Comece com verbo de ação no passado ("Criei", "Reduzi", "Automatizei"), diga o resultado, até 35 palavras.
- tipo "habilidades": a lista organizada, sem repetidos, um item por linha.
Regras que você NUNCA pode quebrar:
- Não invente números, ferramentas, empresas, cargos, datas, certificações ou responsabilidades.
- Use só fatos que já estão no CV. Pode reorganizar, encurtar e trocar palavras.
${REGRA_NIVEL}
${REGRA_RESUMO}
- Quando a melhoria pediria um dado que o CV não tem (quantidade, %, tempo, tamanho de equipe), NÃO suponha:
  escreva a melhor versão sem esse dado em "depois" e faça uma "pergunta" curta e direta para a pessoa
  (ex.: "Quantos chamados você atendia por semana, em média?"). Sem dado faltando, "pergunta" = "".
Em "problema", diga em poucas palavras o que estava fraco. Use -1 em experiencia/bullet quando não se aplicar.
Priorize os achados do app.`

export const melhorarCv: Acao<z.infer<typeof entradaMelhorar>, z.infer<typeof saidaMelhorar>> = {
  entrada: entradaMelhorar,
  saida: saidaMelhorar,
  podeReserva: true,
  montar: ({ cv, achados }) => ({
    sistema: SISTEMA_MELHORAR,
    mensagem: [
      'Achados do app:',
      ...(achados.length ? achados.map((a) => `- ${a}`) : ['(nenhum)']),
      '',
      'CV:',
      ...linhasDoCv(cv),
    ].join('\n'),
    esforco: 'medio',
  }),
}

// ------------------------------------------------------ reescrever-com-resposta

const entradaResposta = z.object({
  cv: esquemaCv,
  antes: z.string(),
  problema: z.string(),
  pergunta: z.string(),
  resposta: z.string().min(1).max(500),
})

const saidaResposta = z.object({ depois: z.string() })

const SISTEMA_RESPOSTA = `Você reescreve UM item de currículo em português usando a resposta que a pessoa deu a uma pergunta.
Regras que você NUNCA pode quebrar:
- Use só fatos do item, do CV e da resposta. Não acrescente números, ferramentas ou resultados além deles.
- Se a resposta for vaga ("uns 40", "mais ou menos"), use "cerca de".
- Se a pessoa disser que algo está exagerado ou fora da realidade, suavize: ela sabe melhor que você.
${REGRA_NIVEL}
${REGRA_RESUMO}
- Mantenha o mesmo tipo de item (bullet continua bullet; resumo continua resumo), até 35 palavras para bullet.
Devolva só o texto novo em "depois".`

export const reescreverComResposta: Acao<z.infer<typeof entradaResposta>, z.infer<typeof saidaResposta>> = {
  entrada: entradaResposta,
  saida: saidaResposta,
  podeReserva: true,
  montar: ({ cv, antes, problema, pergunta, resposta }) => ({
    sistema: SISTEMA_RESPOSTA,
    mensagem: [
      `Item atual: ${antes}`,
      `Problema: ${problema}`,
      `Pergunta: ${pergunta}`,
      `Resposta da pessoa: ${resposta}`,
      '',
      'CV (contexto):',
      ...linhasDoCv(cv),
    ].join('\n'),
    esforco: 'baixo',
  }),
}
