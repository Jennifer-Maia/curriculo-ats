-- Ticket 11: parte da nota ATS que vem da IA (40%), uma por vaga. A parte de regras é recalculada no app.
create table public.avaliacoes_ia (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vaga_id uuid not null,
  nota smallint not null check (nota between 0 and 100),
  resumo text not null default '',
  achados jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now(),
  unique (user_id, vaga_id),
  foreign key (vaga_id, user_id) references public.vagas (id, user_id) on delete cascade
);

alter table public.avaliacoes_ia enable row level security;

create policy "dono" on public.avaliacoes_ia for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.avaliacoes_ia from anon;
grant select, insert, update, delete on public.avaliacoes_ia to authenticated;
