-- Spec 0015: fatos da pessoa (respostas às "Perguntas desta vaga"). Valem para todas as vagas.
create table public.fatos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vaga_id uuid references public.vagas (id) on delete set null,
  assunto text not null check (char_length(assunto) between 1 and 200),
  requisito text not null default '' check (char_length(requisito) <= 500),
  pergunta text not null default '' check (char_length(pergunta) <= 1000),
  resposta text not null default '' check (char_length(resposta) <= 600),
  nivel text not null check (nivel in ('sim', 'pouco', 'nao')),
  experiencia smallint,
  criado_em timestamptz not null default now()
);

create index on public.fatos (user_id, criado_em);

alter table public.fatos enable row level security;

create policy "dono" on public.fatos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.fatos from anon;
grant select, insert, update, delete on public.fatos to authenticated;
