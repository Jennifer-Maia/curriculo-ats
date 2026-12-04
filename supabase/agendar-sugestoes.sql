-- Agendamento diário da busca de vagas sugeridas (spec 0008). NÃO é migration: rodar UMA vez no
-- SQL Editor do Supabase, trocando <REF> pelo id do projeto e <SEGREDO> pelo mesmo valor do secret
-- SEGREDO_CRON da função (supabase secrets set SEGREDO_CRON=...). O segredo fica no Vault, fora do git.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('<SEGREDO>', 'segredo_cron_sugestoes');

-- pg_cron usa UTC: 11h UTC = 8h em Brasília.
select cron.schedule(
  'buscar-sugestoes-8h',
  '0 11 * * *',
  $$
  select net.http_post(
    url := 'https://<REF>.supabase.co/functions/v1/buscar-sugestoes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-segredo-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'segredo_cron_sugestoes')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- Conferir: select * from cron.job; e depois select * from cron.job_run_details order by start_time desc limit 5;
