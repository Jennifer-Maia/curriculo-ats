-- Ticket 13: dados extras de cada sugestão para a tela Adaptar.
alter table public.sugestoes
  add column alvo jsonb not null default '{}'::jsonb,
  add column ganho smallint not null default 0,
  add column faltando text[] not null default '{}',
  add column editado text,
  add column ordem smallint not null default 0;

create index on public.cv_versoes (vaga_id, criado_em desc);
