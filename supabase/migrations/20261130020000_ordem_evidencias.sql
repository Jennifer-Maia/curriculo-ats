-- Ticket 17: manter a ordem dos requisitos como na vaga (obrigatórios primeiro).
alter table public.requisitos_evidencias add column ordem smallint not null default 0;
