import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checarRls } from './rls.ts'

const boa = `
create table public.vagas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cargo text
);
alter table public.vagas enable row level security;
create policy "dono" on public.vagas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
`

describe('checarRls', () => {
  it('aceita tabela com user_id, RLS ligado e regra do dono', () => {
    expect(checarRls(boa)).toEqual([])
  })

  it('reclama de tabela sem RLS ligado', () => {
    const sql = boa.replace(/alter table .*;\n/, '')
    expect(checarRls(sql)).toContainEqual({ tabela: 'vagas', problema: 'RLS não está ligado' })
  })

  it('reclama de tabela sem user_id', () => {
    const sql = boa.replace(/user_id uuid not null[^\n]*\n/, '')
    expect(checarRls(sql)).toContainEqual({ tabela: 'vagas', problema: 'sem coluna user_id' })
  })

  it('reclama de tabela sem regra (policy) do dono', () => {
    const sql = boa.replace(/create policy[\s\S]*$/, '')
    expect(checarRls(sql)).toContainEqual({
      tabela: 'vagas',
      problema: 'sem regra que compare auth.uid() com user_id',
    })
  })
})

describe('checarRls: tabela pública (catálogo)', () => {
  const publica = `
create table public.vagas_solides (
  solides_id text primary key
);
alter table public.vagas_solides enable row level security;
create policy "logado lê" on public.vagas_solides for select to authenticated using (true);
`
  it('aceita catálogo com RLS e só leitura', () => {
    expect(checarRls(publica)).toEqual([])
  })

  it('reclama se o catálogo deixa gravar', () => {
    const sql = publica.replace('for select', 'for all')
    expect(checarRls(sql)).toContainEqual({ tabela: 'vagas_solides', problema: 'tabela pública só pode ter regra de leitura' })
  })

  it('reclama se o catálogo está sem RLS', () => {
    const sql = publica.replace(/alter table .*;\n/, '')
    expect(checarRls(sql)).toContainEqual({ tabela: 'vagas_solides', problema: 'RLS não está ligado' })
  })
})

describe('migrations do projeto', () => {
  const pasta = join(import.meta.dirname, '..', 'supabase', 'migrations')
  const sql = readdirSync(pasta)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => readFileSync(join(pasta, f), 'utf8'))
    .join('\n')

  it('todas as tabelas têm RLS e regra do dono', () => {
    expect(checarRls(sql)).toEqual([])
  })

  it('criam as 7 tabelas da spec', () => {
    for (const t of [
      'cv_base',
      'preferencias',
      'vagas',
      'cv_versoes',
      'sugestoes',
      'requisitos_evidencias',
      'candidaturas',
    ]) {
      expect(sql).toMatch(new RegExp(`create table public\\.${t}\\b`))
    }
  })
})
