-- Vagas sugeridas da Joonow (docs/specs/0010-vagas-sugeridas-joonow.md).
-- O catálogo vagas_solides passa a aceitar a fonte 'joonow' (chave "joonow:<id>").

alter table public.vagas_solides drop constraint vagas_solides_fonte_check;
alter table public.vagas_solides
  add constraint vagas_solides_fonte_check check (fonte in ('solides', 'gupy', 'joonow'));
create index if not exists vagas_solides_fonte_encontrada on public.vagas_solides (fonte, encontrada_em desc);
