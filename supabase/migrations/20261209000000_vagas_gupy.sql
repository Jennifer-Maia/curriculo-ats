-- Vagas sugeridas da Gupy (docs/specs/0009-vagas-sugeridas-gupy.md).
-- O catálogo vagas_solides passa a guardar vagas das duas fontes. Vagas da Gupy usam a chave
-- "gupy:<id>", então vagas_solides_decisoes segue igual. As linhas que já existem ficam como 'solides'.

alter table public.vagas_solides
  add column fonte text not null default 'solides' check (fonte in ('solides', 'gupy')),
  add column salario text not null default '';
