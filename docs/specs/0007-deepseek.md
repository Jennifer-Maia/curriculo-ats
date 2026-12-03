# Spec 0007 — DeepSeek API (Flash)

Status: **guardada** (plano pronto; ligar só quando a Jennifer decidir) · Data: 2026-12-03

## Plano revisado (vale sobre o texto original abaixo)

| Fase | O que faz | Situação |
|---|---|---|
| 0 | Esta spec e o ADR 0004 | feita |
| 1 | Melhorar a limpeza de dados pessoais (`anonimizar.ts`) | feita |
| 2 | Adaptador desligado: `deepseek.ts`, `custo-deepseek.ts` e bloqueio do nome da chave em `segredos.ts` | aguarda decisão |
| 3 | Ligação opcional (`IA_PROVEDOR=deepseek`): `roteador-deepseek.ts`, `ia/index.ts`, `README.md` | aguarda decisão |
| 4 | Gravar a chave, publicar e testar uma vaga | aguarda decisão |

Ajustes ao texto original, conferidos na documentação oficial:

- A API só garante JSON válido, não os campos; pode vir vazio. Pôr o formato no pedido e conferir com Zod.
- O raciocínio vem **ligado** por padrão: desligar em todo pedido.
- Limite de gasto sem tabela nova: conferir `GET /user/balance` antes de cada pedido; parar abaixo de
  US$ 0,20 ou se não der para conferir. O teto real é o saldo pré-pago, sem recarga automática.
- Recusa antes de processar (401, 402, 429, 503): uma vez por Google → OpenRouter, se restar tempo.
  Demora, queda de rede, 500/504, 400/422 ou resposta ruim: erro, sem repetir (pode ter sido cobrado).
- Pedido sem versão limpa (`extrair-cv`): só Google.
- Os termos da API não dizem prazo de guarda nem prometem não treinar: tratar como se treinasse.

Custo estimado por pedido comum (6 mil tokens enviados, 2 mil recebidos): US$ 0,002 a 0,004.

---

# Texto original da proposta

**Repositório:** `Jennifer-Maia/curriculo-ats`  
**Data da auditoria:** 03/12/2026  
**Status:** proposta para revisão — **não implementar antes da aprovação da pessoa responsável**  
**Objetivo:** adicionar a DeepSeek API como provedor direto, preservando a arquitetura e os provedores atuais, com custos controlados e sem comprometer privacidade ou veracidade do currículo.

---

## 1. Resumo executivo

A auditoria encontrou uma base adequada para adicionar outro provedor sem reescrever o app:

- Existe uma interface única `Provedor` em `supabase/functions/_shared/provedor.ts`.
- O handler central (`handler.ts`) autentica, valida a entrada com Zod, aplica limite diário e valida a saída antes de devolvê-la.
- A escolha dos provedores acontece no servidor, em `supabase/functions/ia/index.ts`.
- O cliente do navegador chama apenas a Edge Function `ia`, por `src/ia/cliente.ts`. A chave do provedor não precisa nem deve chegar ao navegador.
- Há testes para handler, Gemini, OpenRouter, anonimização e cliente do Supabase.
- O PDF é gerado localmente; a integração de IA não deve alterar esse fluxo.

**Recomendação:** integrar a DeepSeek como mais um adaptador da interface existente. Não substituir a arquitetura, não reescrever o handler e não mexer no frontend sem necessidade comprovada.

**Modelo pretendido para a primeira versão:** `deepseek-flash`, nome atual documentado pela DeepSeek para o modelo Flash. Não usar aliases antigos como `deepseek-chat` ou `deepseek-reasoner` sem confirmar que continuam válidos.

A integração deve ser conservadora: manter Gemini e OpenRouter disponíveis, introduzir DeepSeek por configuração de ambiente e ter rollback imediato por variável de ambiente.

---

## 2. O que foi conferido no repositório

### 2.1 Caminho de uma chamada de IA

O fluxo identificado é:

1. Telas React chamam a interface `ClienteIA`.
2. `src/ia/cliente.ts` implementa `clienteIASupabase` e chama `functions.invoke('ia', { body: { acao, entrada } })`.
3. A Edge Function `supabase/functions/ia/index.ts` cria o cliente Supabase com o token do usuário.
4. `handler.ts` autentica com `auth.getUser`, valida a ação e o payload com Zod, registra o uso diário e chama o provedor.
5. O resultado volta a passar pelo esquema Zod da ação.
6. A tela recebe o resultado e faz as validações de domínio já existentes.

As telas que fazem chamadas incluem `MeuCvBase.tsx`, `NovaVaga.tsx`, `Vaga.tsx`, `Adaptar.tsx` e `MelhorarCv.tsx`.

A tela `Vaga.tsx` dispara `ligar-requisitos` e `avaliar` em paralelo. Portanto, uma única ação visual de “analisar vaga” pode gerar duas chamadas independentes de IA e consumir dois usos do limite diário atual.

### 2.2 Arquitetura atual de provedores

Arquivos relevantes:

- `supabase/functions/_shared/provedor.ts`: interface `Provedor` e tipo `Pedido`.
- `supabase/functions/_shared/handler.ts`: autenticação, validação, limite e tratamento de erros.
- `supabase/functions/_shared/gemini.ts`: provedor Gemini, JSON Schema e tentativas por modelos.
- `supabase/functions/_shared/openrouter.ts`: reserva gratuita OpenRouter e composição `comReserva`.
- `supabase/functions/_shared/claude.ts`: adaptador Claude.
- `supabase/functions/ia/index.ts`: seleção e composição dos provedores.
- `supabase/functions/_shared/registro.ts`: catálogo das ações de IA.

A interface atual é pequena e suficiente para um adaptador novo:

```ts
export interface Provedor {
  gerar<T>(pedido: Pedido, esquema: z.ZodType<T>): Promise<unknown>
}
```

Não há motivo identificado para trocar essa interface antes de experimentar a integração.

### 2.3 Segurança e credenciais

Pontos positivos observados:

- A chave do provedor é lida em `Deno.env` na Edge Function.
- O navegador chama o Supabase; não chama diretamente a DeepSeek.
- A função autentica o usuário com `auth.getUser(token)`.
- O cliente Supabase usado para RPC carrega o token do usuário.
- O repositório tem verificação de segredos no build, incluindo bloqueio de chaves em `dist/`.

A chave nova deve ficar exclusivamente nos Secrets da Edge Function do Supabase, por exemplo `DEEPSEEK_API_KEY`. Nunca usar prefixo `VITE_`, nunca gravar em arquivo versionado e nunca enviar a chave ao frontend.

### 2.4 Limite diário e registro de uso

A migration `20261130010000_uso_ia.sql` cria `uso_ia` e a função `registrar_uso_ia(p_limite)`:

- a tabela tem RLS;
- a pessoa só pode consultar seus próprios registros;
- `anon` e `authenticated` não recebem acesso direto de escrita;
- a função `SECURITY DEFINER` incrementa atomicamente o contador;
- a função exige `auth.uid()` e só pode ser executada por `authenticated`.

O handler registra o uso **antes** da chamada ao provedor. Isso limita o número de ações iniciadas, mas não é um orçamento monetário: o contador não sabe modelo, tokens, tentativas, custo nem se a chamada foi concluída.

O limite atual é configurável por `IA_LIMITE_DIARIO` (padrão 50). Não deve ser tratado como proteção suficiente contra uma conta inesperada de API paga.

### 2.5 RLS das tabelas conferidas

Foram conferidas as migrations:

- `20261130000000_tabelas_iniciais.sql`: `cv_base`, `preferencias`, `vagas`, `cv_versoes`, `sugestoes`, `requisitos_evidencias` e `candidaturas` têm RLS, políticas por `auth.uid() = user_id`, revogação de acesso de `anon` e grants para `authenticated`.
- `20261130010000_uso_ia.sql`: RLS e política de leitura do próprio usuário; escrita passa pela função RPC.
- `20261130030000_avaliacoes_ia.sql`: RLS e política de dono.
- `20261130050000_melhorias_cv.sql`: RLS e política de dono.

A auditoria foi de código/migrations versionadas, não de execução no projeto Supabase em produção. Claude deve conferir todas as migrations existentes e o estado real do banco antes de propor qualquer alteração. Não criar migration nova para a integração sem necessidade demonstrada.

### 2.6 Anonimização existente

`anonimizar.ts` remove dados como nome, contato, cidade, CPF, RG, CEP, datas completas e links, além de padrões de telefone/e-mail. A ADR `0003-reserva-openrouter.md` explica que empresas, cargos, períodos de emprego e projetos continuam no texto porque são importantes para a análise.

Limitações reconhecidas no próprio projeto:

- a limpeza usa o nome cadastrado no CV e padrões brasileiros;
- dados escritos de formas incomuns podem escapar;
- informações profissionais mantidas podem permitir reidentificação indireta.

O campo `Pedido.anonimo` só é criado quando a ação declara `podeReserva: true`. `extrair-cv` não declara essa permissão porque precisa devolver os dados de contato. Essa distinção deve ser preservada.

---

## 3. Achados que precisam orientar a implementação

### 3.1 Observabilidade de tokens e custos ainda não existe

Os logs atuais registram principalmente ação, duração, sucesso/erro e modelo em alguns logs internos. Não foi encontrada contabilização consolidada de:

- tokens de entrada e saída;
- tokens de cache hit/miss;
- custo estimado por chamada;
- custo por ação e por modelo;
- quantidade de tentativas por solicitação;
- custo acumulado por dia.

A DeepSeek documenta `usage` na resposta. O adaptador deve extrair os campos disponíveis sem depender de um formato presumido: confirmar o schema real da resposta na documentação/API atual.

**Não registrar prompts, currículo, dados pessoais, respostas completas, API key ou cabeçalhos de autorização.**

A instrumentação deve ser pequena e útil. Se a resposta não trouxer usage, registrar `usage_indisponivel` e não inventar estimativa de tokens.

### 3.2 Tentativas e fallback podem multiplicar chamadas

No Gemini, `provedorGemini` pode percorrer a lista de modelos até três voltas quando encontra sobrecarga HTTP 500/503. Erros 429 não são repetidos em sequência; são classificados como cota esgotada.

Com OpenRouter configurado, `index.ts` usa um provedor rápido (50 s) e, em caso de cota/sobrecarga/timeout, pode passar ao provedor paciente (até três voltas) ou à reserva gratuita OpenRouter (até 85 s). O OpenRouter tenta sequencialmente os modelos `:free` configurados.

Isso não significa que todas as chamadas fazem todas as tentativas: depende do erro e da composição ativa. Mesmo assim, uma solicitação pode produzir várias chamadas externas. O contador diário atual registra uma ação lógica, não cada tentativa nem seu custo real.

**Regra para DeepSeek paga:** não repetir automaticamente uma chamada paga por erros ambíguos, timeout ou resposta inválida. Uma falha de timeout pode ocorrer depois de o provedor ter processado e cobrado o pedido. Preferir uma única tentativa, com retry apenas quando a documentação confirmar que o erro ocorreu antes do processamento ou quando houver garantia de idempotência. Não criar retry em loop.

**Não fazer fallback automático Gemini → DeepSeek pago sem consentimento/configuração explícita**, porque isso muda custo e destino dos dados. A reserva gratuita OpenRouter deve continuar independente.

### 3.3 Privacidade é uma decisão de produto, não só uma questão técnica

A API direta pode receber conteúdo do currículo e da vaga. O app atual já tem uma política de anonimização específica para provedores de reserva gratuita. Não presumir que a política do aplicativo de chat da DeepSeek se aplica à Open Platform API: a própria política de privacidade do serviço de chat exclui do seu escopo o tratamento de dados em sistemas downstream construídos por desenvolvedores usando a Open Platform.

Os Termos da Open Platform atribuem ao desenvolvedor responsabilidades de informar os usuários e obter consentimento ou outra base legal para o tratamento de dados pessoais.

Antes de habilitar chamadas com conteúdo identificável, Claude deve consultar os termos e documentos de privacidade/dados aplicáveis especificamente à Open Platform/API, confirmar retenção, uso para treinamento, localização e controles disponíveis, e apresentar o resultado. Não presumir que os dados da API são usados ou não usados para treinamento com base na política do chat.

**Proposta conservadora inicial:**
- DeepSeek só recebe `pedido.anonimo` nas ações em que o app já permite anonimização.
- Se `pedido.anonimo` não existir, DeepSeek não recebe a mensagem original; a ação segue para o provedor atual (por exemplo, Gemini).
- `extrair-cv` permanece no provedor atual, pois precisa processar e devolver os dados de contato.
- Não alterar a função `anonimizar` silenciosamente. Se a auditoria revelar que precisa de melhoria, abrir uma proposta separada, com testes e aprovação.
- Antes de qualquer modo que envie dados pessoais à DeepSeek, apresentar à responsável uma decisão explícita, com resumo claro das condições contratuais e de privacidade da API.

Essa proposta permite testar DeepSeek Flash nas tarefas profissionais anonimizáveis, sem ampliar automaticamente o compartilhamento de dados.

---

## 4. Modelo e preços oficiais consultados em 03/12/2026

Fonte oficial: https://api-docs.deepseek.com/quick_start/pricing/

A tabela oficial consultada lista:

| Modelo API | Entrada cache miss / 1M tokens | Entrada cache hit / 1M tokens | Saída / 1M tokens |
|---|---:|---:|---:|
| `deepseek-flash` | US$ 0,15 fora de pico / US$ 0,30 pico | US$ 0,003 fora de pico / US$ 0,006 pico | US$ 0,60 fora de pico / US$ 1,20 pico |
| `deepseek-v4-pro` | US$ 0,66 fora de pico / US$ 1,32 pico | US$ 0,022 fora de pico / US$ 0,044 pico | US$ 1,98 fora de pico / US$ 3,96 pico |

- Preços são por milhão de tokens.
- Horários de pico: 01:00–04:00 e 06:00–10:00 UTC, de segunda a sexta, exceto feriados públicos chineses.
- Fora desses horários, vale o preço fora de pico.
- A documentação indica `deepseek-flash` como nome de API para DeepSeek-V4.1-Flash-1017.
- A documentação informa suporte a JSON Output.
- A DeepSeek pode alterar os preços; conferir a tabela oficial antes de configurar limites.

Não converter isso em “preço fixo por currículo”: o custo depende dos tokens efetivos de entrada/saída, cache e horário. O código deve calcular custo estimado a partir do usage retornado pela API e da tabela configurada, deixando explícita a versão/data dos preços.

Links oficiais adicionais:
- API: https://api-docs.deepseek.com/api/deepseek-api/
- Termos Open Platform: https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html
- Política de privacidade publicada: https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html

**Atenção:** a política de privacidade do serviço de chat não deve ser tratada como política específica de tratamento dos dados enviados pela API. Confirmar as regras específicas da Open Platform antes de liberar dados pessoais.

---

## 5. Escopo proposto

### Incluído

1. Criar adaptador `provedorDeepSeek` que implemente `Provedor`.
2. Usar a API oficial e endpoint documentado pela DeepSeek, com modelo configurável e padrão inicial `deepseek-flash`.
3. Usar saída JSON estruturada compatível com os esquemas existentes; confirmar compatibilidade do JSON Output com o formato efetivamente usado pelo projeto.
4. Validar toda resposta com Zod, mantendo a validação final do handler.
5. Guardar `DEEPSEEK_API_KEY` apenas nos Secrets da Edge Function.
6. Configurar seleção via variável de ambiente, preservando Gemini, Claude e OpenRouter.
7. Usar DeepSeek apenas quando houver `pedido.anonimo`, na primeira versão.
8. Registrar usage/custo sem conteúdo sensível, caso os dados estejam disponíveis na resposta.
9. Definir limite monetário de segurança configurável e desligamento rápido do provedor.
10. Adicionar testes unitários e documentação de configuração/rollback.

### Fora de escopo

- Reescrever `handler.ts`, `Provedor`, as ações ou o frontend.
- Migrar toda a aplicação para DeepSeek.
- Alterar o fluxo de importação de PDF/DOCX.
- Alterar a geração local de PDF.
- Remover Gemini, Claude ou OpenRouter.
- Alterar schemas/tabelas sem necessidade demonstrada.
- Enviar dados pessoais para DeepSeek por padrão.
- Criar sistema de billing complexo ou dashboard de custos nesta etapa.
- Alterar prompts de negócio sem necessidade demonstrada para compatibilidade.

---

## 6. Requisitos técnicos

### 6.1 Adaptador

- Implementar em `_shared/deepseek.ts`, ou no local que respeite a organização real do repositório.
- Seguir a interface `Provedor`.
- Usar `fetch` nativo ou SDK somente se houver benefício claro; evitar dependência pesada sem necessidade.
- Endpoint, autenticação Bearer e formato de payload devem seguir a documentação oficial atual.
- Modelo via variável `DEEPSEEK_MODELO`, padrão `deepseek-flash`.
- Nunca incluir chave em logs ou mensagens de erro.
- Timeout explícito e compatível com o limite máximo da Edge Function.
- Não habilitar thinking mode por padrão sem demonstrar que é necessário para as ações atuais e que o custo/latência compensam.
- Definir limites razoáveis de saída por ação, sem truncar silenciosamente respostas válidas.
- Se `pedido.anonimo` estiver ausente, não enviar `pedido.mensagem` para DeepSeek. Retornar erro tipado que permita ao roteador seguir o provedor atual sem expor os dados.

### 6.2 JSON e validação

- Preferir o modo estruturado oficialmente suportado pela DeepSeek, se compatível com os esquemas atuais.
- Não confiar apenas na garantia do provedor: executar `esquema.safeParse` no adaptador e manter a validação do handler.
- Tratar resposta vazia, JSON inválido, formato incompleto, recusa e truncamento com erros tipados.
- Nunca salvar resposta fora do schema.
- Não converter falha de validação em nova tentativa paga ilimitada.

### 6.3 Roteamento e fallback

- Preservar seleção de provedor existente por configuração.
- Não mudar silenciosamente o default global do app.
- Primeira implantação em modo opt-in por secret/configuração; Gemini continua como rollback.
- DeepSeek só recebe conteúdo anonimizado nesta etapa.
- Não usar DeepSeek pago como fallback automático de Gemini por padrão.
- OpenRouter permanece como reserva gratuita, com sua própria regra de anonimização e filtro `:free`.
- Deixar explícita a precedência entre provedores em `index.ts` e documentá-la.
- Não duplicar a mesma chamada em dois provedores se a primeira chamada puder ter sido processada/cobrada.
- Classificar erros: autenticação/chave (401), saldo/conta (402), limite (429), payload/modelo inválido (400/422), servidor (5xx), timeout e falha de rede. Confirmar códigos oficiais e não supor que todos são recuperáveis.
- Em 402/saldo insuficiente, não repetir e não alternar automaticamente para outro provedor pago.

### 6.4 Custo e proteção financeira

- Capturar `usage` da resposta oficial: tokens de entrada, tokens de saída e, se disponível, cache hit/miss.
- Guardar somente metadados agregados: data, ação, provedor, modelo, status, duração, número de tentativas, tokens e custo estimado.
- Não persistir prompts, currículo, resposta textual, e-mail, nome, telefone ou token de autenticação em logs de observabilidade.
- Não confiar em dados de custo enviados pelo browser.
- Configurar valores de preço por milhão de tokens em um único lugar, com data de atualização e comentários para atualizar pela fonte oficial.
- Calcular o custo estimado no servidor.
- Criar um limite de orçamento simples e fail-closed: se o limite configurado for atingido ou não puder ser verificado, não iniciar nova chamada paga.
- Se persistência de custo exigir tabela nova, apresentar migration e política RLS em separado para aprovação. Não adicionar uma tabela sem avaliar se logs agregados/limite operacional simples bastam.
- O contador diário `uso_ia` continua existindo, mas não substitui orçamento monetário.

### 6.5 Privacidade

- Manter a regra de que somente ações `podeReserva` podem usar texto anonimizado.
- Para DeepSeek, usar a versão anonimizada como regra obrigatória inicial.
- Verificar se o anonimizado realmente remove dados pessoais de cada payload; criar testes por ação, não apenas teste unitário genérico.
- Não enviar CV bruto, contato, links pessoais, dados sensíveis ou texto original de importação para DeepSeek.
- Não logar payloads.
- Documentar que empresas, cargos, períodos e projetos podem continuar no texto e que isso reduz, mas não elimina, o risco de identificação.
- Antes de habilitar conteúdo identificável, apresentar as regras específicas da API e solicitar decisão explícita da responsável.

### 6.6 Segredos e deploy

- Novo secret: `DEEPSEEK_API_KEY`.
- Variáveis opcionais: `DEEPSEEK_MODELO`, limite de custo e chave de ativação/roteamento, com nomes consistentes com o padrão atual.
- Configurar apenas no Supabase Edge Functions → Secrets.
- Não gravar a chave em `.env.local` do frontend, `VITE_*`, código, documentação com valor real, fixture ou commit.
- Atualizar o guia de deploy e rollback.
- O build de frontend deve continuar sem a chave DeepSeek e o script de detecção de segredos deve continuar passando.

---

## 7. Testes obrigatórios

Usar cliente/fetch falso; testes não devem chamar a API real nem gastar créditos.

1. Chamada válida envia o modelo correto e Bearer token, e retorna objeto validado.
2. O payload usa somente a mensagem anonimizada.
3. Sem `pedido.anonimo`, nenhuma chamada HTTP é feita para DeepSeek.
4. Resposta JSON válida é convertida e validada.
5. JSON inválido, resposta vazia, schema incorreto e truncamento são rejeitados.
6. Erro 400/422 não gera retry.
7. Erro 401/402 não gera retry nem fallback pago automático.
8. Erro 429 segue política documentada e não entra em loop.
9. Erro 5xx e timeout respeitam limite de tentativas e prazo total.
10. Não há retry que duplique uma chamada potencialmente cobrada.
11. Usage ausente não produz custo inventado.
12. Usage presente calcula custo conforme preço configurado e horário aplicável.
13. Limite de orçamento impede chamada nova quando atingido.
14. Falha no registro de custo/limite resulta em comportamento seguro (fail-closed para provedor pago).
15. Logs não contêm chave, currículo, prompts, nome, e-mail, telefone ou resposta completa.
16. `handler.test.ts` continua passando e a validação final do handler continua ativa.
17. `clienteIASupabase` e testes de tela continuam sem precisar conhecer a DeepSeek.
18. `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam.
19. `scripts/checar-segredos.ts` continua bloqueando qualquer segredo no bundle.
20. Testar rollback de configuração para Gemini sem alteração de código no frontend.

---

## 8. Critérios de aceite

- [ ] DeepSeek implementada como adaptador novo, sem duplicar handler ou criar uma arquitetura paralela.
- [ ] O frontend continua chamando apenas a Edge Function `ia`.
- [ ] A chave nunca aparece no browser, build, logs ou Git.
- [ ] Primeira versão envia somente conteúdo anonimizado à DeepSeek.
- [ ] `extrair-cv` continua no provedor atual enquanto depender de dados de contato.
- [ ] JSON validado pelo schema Zod da ação.
- [ ] Sem retries pagos desnecessários ou fallback pago silencioso.
- [ ] Usage e custo estimado registrados sem conteúdo pessoal, quando a API disponibilizar os dados.
- [ ] Limite monetário e kill switch documentados e testados.
- [ ] Gemini, Claude e OpenRouter continuam disponíveis.
- [ ] Rollback por variável de ambiente testado.
- [ ] Todos os testes, lint, typecheck e build passam.
- [ ] README/ADR/specs atualizados com modelo, configuração, privacidade, custos e rollback.

---

## 9. Plano de execução proposto

### Fase 0 — Reconhecimento e validação (sem editar código)

Claude Code deve:

1. Ler `CLAUDE.md`, `docs/como-trabalhamos.md`, `docs/visao.md`, ADRs, specs e `package.json`.
2. Ler o código atual da branch em que a pessoa está trabalhando; não assumir que esta auditoria corresponde exatamente ao working tree local.
3. Mapear todas as ações, quais podem usar anonimização e os payloads enviados por cada uma.
4. Conferir todas as migrations e políticas RLS, inclusive migrations recentes ainda não cobertas nesta auditoria.
5. Conferir os testes e o comportamento atual de retry/fallback.
6. Consultar documentação atual da DeepSeek API, JSON Output, usage, erros, limites e termos específicos da Open Platform.
7. Apresentar uma matriz: ação → dados enviados → pode anonimizar? → provedor atual → proposta DeepSeek.
8. Apresentar plano incremental, arquivos que pretende tocar, riscos, testes, rollback e qualquer migration proposta.

**Parar e pedir aprovação. Não implementar nesta fase.**

### Fase 1 — Adaptador isolado

Após aprovação:

- Criar adaptador e testes unitários.
- Não alterar o roteamento padrão ainda.
- Validar formato JSON, timeout, erros e usage com respostas simuladas.

### Fase 2 — Roteamento opt-in e proteção

Após aprovação da fase 1:

- Adicionar configuração no servidor.
- Restringir DeepSeek a payload anonimizado.
- Adicionar proteção de custo/limite e logs sem conteúdo.
- Manter Gemini como rollback e OpenRouter gratuito separado.

### Fase 3 — Validação e documentação

- Rodar suíte completa.
- Revisar diff e segredos.
- Atualizar documentação/ADR.
- Apresentar como configurar secret, ativar, monitorar e voltar para Gemini.
- Não publicar/deployar nem alterar secrets reais sem autorização explícita.

---

## 10. Regras de trabalho para Claude Code

- Trabalhar no padrão do projeto: spec → tickets pequenos → TDD → implementação → review.
- Não reescrever arquivos inteiros por conveniência.
- Não adicionar dependências sem justificar.
- Não alterar contratos públicos, schemas ou banco sem necessidade comprovada.
- Não remover comportamento existente.
- Não alterar prompts de currículo sem demonstrar a necessidade e preservar testes de veracidade.
- Nunca inventar experiências, ferramentas, datas, números, certificações ou responsabilidades no currículo.
- Preservar `nunca-inventar`, validação item a item e revisão humana.
- Não executar deploy, migration remota, alteração de secret ou compra de créditos.
- Se encontrar problema fora do escopo (ex.: segurança de `buscar-vaga`), registrar separadamente; não aproveitar a tarefa para refatorar esse fluxo.
- Se esta spec conflitar com o código atual, explicar a divergência e propor ajuste antes de implementar.

---

## 11. Referências do repositório auditadas

- `CLAUDE.md`
- `docs/visao.md`
- `docs/como-trabalhamos.md`
- `docs/contexto-inicial.md`
- `docs/decisoes/0003-reserva-openrouter.md`
- `docs/specs/0003-vaga-pelo-link.md`
- `docs/specs/0004-kit-candidatura.md`
- `docs/specs/0006-organizar-vagas.md`
- `src/ia/cliente.ts`
- `src/servicos.ts`
- `src/telas/MeuCvBase.tsx`
- `src/telas/NovaVaga.tsx`
- `src/telas/Vaga.tsx`
- `src/telas/Adaptar.tsx`
- `src/telas/MelhorarCv.tsx`
- `supabase/functions/ia/index.ts`
- `supabase/functions/_shared/handler.ts`
- `supabase/functions/_shared/provedor.ts`
- `supabase/functions/_shared/gemini.ts`
- `supabase/functions/_shared/openrouter.ts`
- `supabase/functions/_shared/claude.ts`
- `supabase/functions/_shared/anonimizar.ts`
- `supabase/functions/_shared/registro.ts`
- `supabase/functions/_shared/acoes/*.ts`
- `supabase/migrations/20261130000000_tabelas_iniciais.sql`
- `supabase/migrations/20261130010000_uso_ia.sql`
- `supabase/migrations/20261130020000_ordem_evidencias.sql`
- `supabase/migrations/20261130030000_avaliacoes_ia.sql`
- `supabase/migrations/20261130050000_melhorias_cv.sql`
- `scripts/rls.ts`

## 12. Observação final

Esta spec é uma proposta técnica baseada na leitura do repositório remoto em 03/12/2026 e na documentação oficial consultada nessa data. Ela não substitui a conferência do working tree, do banco Supabase real, dos secrets ou das condições contratuais vigentes. A primeira tarefa de Claude Code é validar essas diferenças e apresentar o plano — não começar a codar.
