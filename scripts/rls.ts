/**
 * Confere, no texto SQL das migrations, se cada tabela criada é protegida por dono:
 * tem coluna user_id, RLS ligado e uma regra (policy) que compara auth.uid() com user_id.
 * Função pura: só lê o texto. Não substitui testar no banco, mas pega esquecimentos.
 */
export type ProblemaRls = { tabela: string; problema: string }

/**
 * Catálogos de dados PÚBLICOS (sem dado pessoal), que todo logado lê e só o servidor grava.
 * Exigência: RLS ligado e só regras de leitura (for select).
 */
export const TABELAS_PUBLICAS = ['vagas_solides']

const CRIAR_TABELA = /create table(?: if not exists)? public\.(\w+)\s*\(([\s\S]*?)\n\);/gi

export function checarRls(sql: string): ProblemaRls[] {
  const texto = sql.replace(/--[^\n]*/g, '') // ignora comentários
  const problemas: ProblemaRls[] = []

  for (const [, tabela, corpo] of texto.matchAll(CRIAR_TABELA)) {
    if (TABELAS_PUBLICAS.includes(tabela)) {
      problemas.push(...checarPublica(texto, tabela))
      continue
    }
    if (!/\buser_id\s+uuid\b/i.test(corpo)) {
      problemas.push({ tabela, problema: 'sem coluna user_id' })
    }
    if (!rlsLigado(texto, tabela)) {
      problemas.push({ tabela, problema: 'RLS não está ligado' })
    }
    const policies = regras(texto, tabela)
    const temDono = policies.some((p) => /auth\.uid\(\)/i.test(p) && /\buser_id\b/i.test(p))
    if (!temDono) {
      problemas.push({ tabela, problema: 'sem regra que compare auth.uid() com user_id' })
    }
  }
  return problemas
}

const rlsLigado = (texto: string, tabela: string) =>
  new RegExp(`alter table public\\.${tabela}\\s+enable row level security`, 'i').test(texto)

const regras = (texto: string, tabela: string) =>
  [...texto.matchAll(new RegExp(`create policy[^;]*?on public\\.${tabela}\\b[^;]*;`, 'gi'))].map(([p]) => p)

function checarPublica(texto: string, tabela: string): ProblemaRls[] {
  const problemas: ProblemaRls[] = []
  if (!rlsLigado(texto, tabela)) problemas.push({ tabela, problema: 'RLS não está ligado' })
  if (regras(texto, tabela).some((p) => !/\bfor select\b/i.test(p)))
    problemas.push({ tabela, problema: 'tabela pública só pode ter regra de leitura' })
  return problemas
}
