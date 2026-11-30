/**
 * Confere, no texto SQL das migrations, se cada tabela criada é protegida por dono:
 * tem coluna user_id, RLS ligado e uma regra (policy) que compara auth.uid() com user_id.
 * Função pura: só lê o texto. Não substitui testar no banco, mas pega esquecimentos.
 */
export type ProblemaRls = { tabela: string; problema: string }

const CRIAR_TABELA = /create table(?: if not exists)? public\.(\w+)\s*\(([\s\S]*?)\n\);/gi

export function checarRls(sql: string): ProblemaRls[] {
  const texto = sql.replace(/--[^\n]*/g, '') // ignora comentários
  const problemas: ProblemaRls[] = []

  for (const [, tabela, corpo] of texto.matchAll(CRIAR_TABELA)) {
    if (!/\buser_id\s+uuid\b/i.test(corpo)) {
      problemas.push({ tabela, problema: 'sem coluna user_id' })
    }
    const rls = new RegExp(`alter table public\\.${tabela}\\s+enable row level security`, 'i')
    if (!rls.test(texto)) {
      problemas.push({ tabela, problema: 'RLS não está ligado' })
    }
    const policies = [...texto.matchAll(new RegExp(`create policy[^;]*?on public\\.${tabela}\\b[^;]*;`, 'gi'))]
    const temDono = policies.some(([p]) => /auth\.uid\(\)/i.test(p) && /\buser_id\b/i.test(p))
    if (!temDono) {
      problemas.push({ tabela, problema: 'sem regra que compare auth.uid() com user_id' })
    }
  }
  return problemas
}
