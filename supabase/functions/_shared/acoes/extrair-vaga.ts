import { z } from 'zod'
import type { Acao } from '../acoes.ts'

/** Mesmo formato do tipo `VagaExtraida` do app (src/dominio/tipos.ts). */
export const esquemaVaga = z.object({
  cargo: z.string(),
  empresa: z.string(),
  modelo: z.enum(['remoto', 'hibrido', 'presencial']).nullable(),
  obrigatorios: z.array(z.string()),
  desejaveis: z.array(z.string()),
  palavrasChave: z.array(z.string()),
  valores: z.array(z.string()),
})

const SISTEMA = `Você lê descrições de vagas de emprego e organiza as informações. Regras:
- Use só o que está no texto. Não invente nada; campo ausente = "" (ou lista vazia, ou modelo null).
- cargo e empresa: como aparecem no texto.
- modelo: "remoto", "hibrido" ou "presencial" se o texto disser; senão null.
- obrigatorios: requisitos exigidos (frases curtas, fiéis ao texto).
- desejaveis: diferenciais / "desejável" / "será um plus".
- palavrasChave: termos que um filtro de currículo (ATS) procuraria: ferramentas, tecnologias,
  certificações e competências, um termo por item, escritos como no texto, sem repetir.
- valores: valores/cultura da empresa citados no texto.`

export const extrairVaga: Acao<{ texto: string }, z.infer<typeof esquemaVaga>> = {
  entrada: z.object({ texto: z.string().trim().min(50).max(40_000) }),
  saida: esquemaVaga,
  podeReserva: true,
  montar: ({ texto }) => ({
    sistema: SISTEMA,
    mensagem: `Descrição da vaga:\n"""\n${texto}\n"""`,
    esforco: 'baixo',
  }),
}
