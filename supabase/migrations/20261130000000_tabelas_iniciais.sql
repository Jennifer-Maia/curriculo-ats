-- Tabelas do MVP (docs/specs/0001-mvp.md, seção "Dados").
-- Regra de ouro: toda linha tem dono (user_id) e o RLS só deixa cada pessoa ver/mexer no que é seu.
-- Tabelas "filhas" usam chave composta (id, user_id) para não apontar para dados de outra pessoa.

-- Atualiza a coluna atualizado_em sozinho a cada UPDATE.
create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

-- CV base (um por pessoa) -------------------------------------------------
create table public.cv_base (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  secoes jsonb not null default '{}'::jsonb,
  texto_original text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Preferências (uma por pessoa) -------------------------------------------
create table public.preferencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  areas_alvo text[] not null default '{}',
  modelo_trabalho text[] not null default '{}'
    check (modelo_trabalho <@ array['remoto', 'hibrido', 'presencial']::text[]),
  salario_min numeric,
  salario_max numeric,
  locais text[] not null default '{}',
  atualizado_em timestamptz not null default now(),
  check (salario_min is null or salario_max is null or salario_min <= salario_max)
);

-- Vagas -------------------------------------------------------------------
create table public.vagas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cargo text,
  empresa text,
  link text,
  texto text not null default '',
  modelo text check (modelo in ('remoto', 'hibrido', 'presencial')),
  requisitos jsonb not null default '[]'::jsonb,
  palavras_chave text[] not null default '{}',
  valores text[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (id, user_id)
);

-- Versões do CV adaptadas para uma vaga -----------------------------------
create table public.cv_versoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vaga_id uuid not null,
  conteudo jsonb not null default '{}'::jsonb,
  nota_ats smallint check (nota_ats between 0 and 100),
  aderencia smallint check (aderencia between 0 and 100),
  criado_em timestamptz not null default now(),
  unique (id, user_id),
  foreign key (vaga_id, user_id) references public.vagas (id, user_id) on delete cascade
);

-- Sugestões da IA, item a item --------------------------------------------
create table public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  versao_id uuid not null,
  secao text not null,
  item text,
  antes text,
  depois text,
  motivo text,
  origem_no_cv jsonb not null default '[]'::jsonb,
  estado text not null default 'pendente'
    check (estado in ('pendente', 'aceita', 'editada', 'recusada', 'bloqueada')),
  criado_em timestamptz not null default now(),
  foreign key (versao_id, user_id) references public.cv_versoes (id, user_id) on delete cascade
);

-- Requisitos da vaga × trechos do CV base ---------------------------------
create table public.requisitos_evidencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vaga_id uuid not null,
  requisito text not null,
  obrigatorio boolean not null default true,
  trechos_cv jsonb not null default '[]'::jsonb,
  status text not null check (status in ('comprovado', 'parcial', 'falta')),
  foreign key (vaga_id, user_id) references public.vagas (id, user_id) on delete cascade
);

-- Candidaturas ------------------------------------------------------------
create table public.candidaturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vaga_id uuid not null,
  versao_id uuid,
  data date not null default current_date,
  status text not null default 'candidatei'
    check (status in ('salva', 'candidatei', 'em_processo', 'entrevista', 'oferta', 'recusada', 'desisti')),
  observacao text,
  atualizado_em timestamptz not null default now(),
  foreign key (vaga_id, user_id) references public.vagas (id, user_id) on delete cascade,
  foreign key (versao_id, user_id) references public.cv_versoes (id, user_id)
);

-- Índices para as consultas mais comuns -----------------------------------
create index on public.vagas (user_id, criado_em desc);
create index on public.cv_versoes (vaga_id);
create index on public.sugestoes (versao_id);
create index on public.requisitos_evidencias (vaga_id);
create index on public.candidaturas (user_id, data desc);
create index on public.candidaturas (vaga_id);
create index on public.candidaturas (versao_id);

-- atualizado_em automático ------------------------------------------------
create trigger cv_base_atualizado before update on public.cv_base
  for each row execute function public.tocar_atualizado_em();
create trigger preferencias_atualizado before update on public.preferencias
  for each row execute function public.tocar_atualizado_em();
create trigger candidaturas_atualizado before update on public.candidaturas
  for each row execute function public.tocar_atualizado_em();

-- RLS: cada pessoa só vê e mexe no que é seu ------------------------------
alter table public.cv_base enable row level security;
alter table public.preferencias enable row level security;
alter table public.vagas enable row level security;
alter table public.cv_versoes enable row level security;
alter table public.sugestoes enable row level security;
alter table public.requisitos_evidencias enable row level security;
alter table public.candidaturas enable row level security;

create policy "dono" on public.cv_base for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.preferencias for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.vagas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.cv_versoes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.sugestoes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.requisitos_evidencias for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.candidaturas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Acesso pela API só para quem está logado (o RLS acima filtra as linhas).
revoke all on public.cv_base, public.preferencias, public.vagas, public.cv_versoes,
  public.sugestoes, public.requisitos_evidencias, public.candidaturas from anon;
grant select, insert, update, delete on public.cv_base, public.preferencias, public.vagas,
  public.cv_versoes, public.sugestoes, public.requisitos_evidencias, public.candidaturas
  to authenticated;
