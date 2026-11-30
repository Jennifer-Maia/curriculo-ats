-- Spec 0002 (issue #31): rodadas de "Melhorar CV base". Cada rodada guarda os itens e o estado de cada um.
create table public.melhorias_cv (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  itens jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now()
);

create index on public.melhorias_cv (user_id, criado_em desc);

alter table public.melhorias_cv enable row level security;

create policy "dono" on public.melhorias_cv for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.melhorias_cv from anon;
grant select, insert, update, delete on public.melhorias_cv to authenticated;
