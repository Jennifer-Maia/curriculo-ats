import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import './index.css'
import App from './App.tsx'
import { autenticacaoSupabase, lerConfigSupabase } from './auth/autenticacao.ts'

const raiz = createRoot(document.getElementById('root')!)

try {
  const { url, chave } = lerConfigSupabase(import.meta.env)
  const supabase = createClient(url, chave)
  const auth = autenticacaoSupabase(supabase.auth, window.location.origin)
  raiz.render(
    <StrictMode>
      <App auth={auth} />
    </StrictMode>,
  )
} catch (e) {
  raiz.render(
    <main className="pagina">
      <p role="alert">{e instanceof Error ? e.message : 'Erro ao iniciar o app.'}</p>
    </main>,
  )
}
