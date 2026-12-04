-- Vagas sugeridas da Sólides (docs/specs/0008-vagas-sugeridas-solides.md).
-- vagas_solides: catálogo de vagas PÚBLICAS (sem dado pessoal). Só a função buscar-sugestoes grava
-- (chave de serviço); quem está logado só lê.
-- vagas_solides_decisoes: o que cada pessoa fez com a sugestão (trouxe ou descartou). RLS de dono.

create table public.vagas_solides (
  solides_id text primary key,
  cargo text not null default '',
  empresa text not null default '',
  local text not null default '',
  contrato text not null default '',
  senioridade text not null default '',
  link text not null default '',
  descricao text not null default '',
  publicada_em date,
  encontrada_em timestamptz not null default now()
);

create index on public.vagas_solides (encontrada_em desc);

alter table public.vagas_solides enable row level security;
create policy "logado lê" on public.vagas_solides for select to authenticated using (true);
revoke all on public.vagas_solides from anon, authenticated;
grant select on public.vagas_solides to authenticated;

create table public.vagas_solides_decisoes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  solides_id text not null references public.vagas_solides (solides_id) on delete cascade,
  decisao text not null check (decisao in ('trazida', 'descartada')),
  criado_em timestamptz not null default now(),
  primary key (user_id, solides_id)
);

alter table public.vagas_solides_decisoes enable row level security;
create policy "dono" on public.vagas_solides_decisoes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.vagas_solides_decisoes from anon;
grant select, insert, update, delete on public.vagas_solides_decisoes to authenticated;
