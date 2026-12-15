import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import './index.css'
import App from './App.tsx'
import { autenticacaoSupabase, lerConfigSupabase } from './auth/autenticacao.ts'
import { repositorioCvSupabase } from './dados/cv-base.ts'
import { repositorioVagasSupabase } from './dados/vagas.ts'
import { repositorioEvidenciasSupabase } from './dados/evidencias.ts'
import { repositorioAvaliacoesSupabase } from './dados/avaliacoes.ts'
import { repositorioAdaptacoesSupabase } from './dados/adaptacoes.ts'
import { repositorioCandidaturasSupabase } from './dados/candidaturas.ts'
import { repositorioPreferenciasSupabase } from './dados/preferencias.ts'
import { repositorioMelhoriasSupabase } from './dados/melhorias.ts'
import { repositorioSugestoesSupabase } from './dados/sugestoes.ts'
import { repositorioFatosSupabase } from './dados/fatos.ts'
import type { Servicos } from './servicos.ts'
import { buscadorVagaSupabase, clienteIASupabase } from './ia/cliente.ts'

const raiz = createRoot(document.getElementById('root')!)

try {
  const { url, chave } = lerConfigSupabase(import.meta.env)
  const supabase = createClient(url, chave)
  const auth = autenticacaoSupabase(supabase.auth, window.location.origin)
  const servicos: Servicos = {
    auth,
    ia: clienteIASupabase(supabase.functions),
    buscarVaga: buscadorVagaSupabase(supabase.functions),
    cvBase: repositorioCvSupabase(supabase),
    vagas: repositorioVagasSupabase(supabase),
    evidencias: repositorioEvidenciasSupabase(supabase),
    avaliacoes: repositorioAvaliacoesSupabase(supabase),
    adaptacoes: repositorioAdaptacoesSupabase(supabase),
    candidaturas: repositorioCandidaturasSupabase(supabase),
    preferencias: repositorioPreferenciasSupabase(supabase),
    melhorias: repositorioMelhoriasSupabase(supabase),
    sugestoes: repositorioSugestoesSupabase(supabase, supabase.functions),
    fatos: repositorioFatosSupabase(supabase),
  }
  raiz.render(
    <StrictMode>
      <App servicos={servicos} />
    </StrictMode>,
  )
} catch (e) {
  raiz.render(
    <main className="pagina">
      <p role="alert">{e instanceof Error ? e.message : 'Erro ao iniciar o app.'}</p>
    </main>,
  )
}
