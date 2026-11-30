-- Limite diário de uso da IA (evitar conta surpresa). Ticket 4.
-- A contagem só muda pela função registrar_uso_ia (atômica); a pessoa pode só ler a própria.

create table public.uso_ia (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia date not null default current_date,
  usos integer not null default 0 check (usos >= 0),
  primary key (user_id, dia)
);

alter table public.uso_ia enable row level security;

create policy "dono lê" on public.uso_ia for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.uso_ia from anon, authenticated;
grant select on public.uso_ia to authenticated;

-- Soma 1 uso de hoje para quem está logado. Devolve false (sem somar) se já chegou ao limite.
create or replace function public.registrar_uso_ia(p_limite integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_usos integer;
begin
  if v_user is null then
    return false;
  end if;

  insert into public.uso_ia (user_id, dia, usos)
  values (v_user, current_date, 1)
  on conflict (user_id, dia) do update
    set usos = public.uso_ia.usos + 1
    where public.uso_ia.usos < p_limite
  returning usos into v_usos;

  return v_usos is not null;
end;
$$;

revoke all on function public.registrar_uso_ia(integer) from public, anon;
grant execute on function public.registrar_uso_ia(integer) to authenticated;
