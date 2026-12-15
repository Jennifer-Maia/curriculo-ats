import type { Autenticacao } from './auth/autenticacao'
import type { RepositorioAdaptacoes } from './dados/adaptacoes'
import type { RepositorioAvaliacoes } from './dados/avaliacoes'
import type { RepositorioCandidaturas } from './dados/candidaturas'
import type { RepositorioPreferencias } from './dados/preferencias'
import type { RepositorioMelhorias } from './dados/melhorias'
import type { RepositorioCv } from './dados/cv-base'
import type { RepositorioEvidencias } from './dados/evidencias'
import type { RepositorioFatos } from './dados/fatos'
import type { RepositorioVagas } from './dados/vagas'
import type { RepositorioSugestoes } from './dados/sugestoes'
import type { BuscadorVaga, ClienteIA } from './ia/cliente'

/** Tudo que o app usa de fora (Supabase, IA). Em main.tsx vem o real; nos testes, versões falsas. */
export type Servicos = {
  auth: Autenticacao
  ia: ClienteIA
  buscarVaga: BuscadorVaga
  cvBase: RepositorioCv
  vagas: RepositorioVagas
  evidencias: RepositorioEvidencias
  avaliacoes: RepositorioAvaliacoes
  adaptacoes: RepositorioAdaptacoes
  candidaturas: RepositorioCandidaturas
  preferencias: RepositorioPreferencias
  melhorias: RepositorioMelhorias
  sugestoes: RepositorioSugestoes
  fatos: RepositorioFatos
}
