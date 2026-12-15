-- Spec 0014: nota da análise completa (regras + IA) do CV adaptado. Null = ainda não calculada,
-- ou o texto mudou depois do cálculo.
alter table public.cv_versoes
  add column nota_completa smallint check (nota_completa between 0 and 100);
