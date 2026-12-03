# 0003 — IA reserva grátis (OpenRouter)

Data: 2026-12-03 · Status: aceita

## Decisão

Se o Gemini estiver sem cota, ocupado ou lento, o app tenta modelos grátis do OpenRouter.

- **Só grátis:** o código ignora modelo que não termine em `:free`.
- **Sem dados pessoais:** nome, contato, cidade, CPF, RG, CEP, datas completas e links são trocados por
  `[removido]` antes do envio, porque esses modelos podem treinar com o conteúdo.
- **Importar CV** nunca usa a reserva, porque precisa dos dados pessoais.
- Resposta fora do formato ou com a marca `[removido]` é descartada.

## Limites conhecidos

- Empresas, cargos, datas de emprego e projetos continuam no texto (a análise precisa deles).
- Também são tirados endereço, partes da cidade, data curta e nome de recrutador depois de pistas como
  "Contato:". Não dá para garantir todo nome: o seu próprio nome dentro do texto da vaga pode passar.
- A limpeza usa o nome do CV base e padrões brasileiros; um dado escrito de forma incomum pode escapar.
- Grátis: 50 pedidos por dia e 20 por minuto. A lista de modelos muda; troque em `OPENROUTER_MODELOS`.

## Recusados

DeepSeek pago (só grátis por ora) e OmniRoute (precisa ficar ligado; risco para contas de terceiros).

## Ajuste de 2026-12-03

Os registros mostraram Google em 503 e os grátis lentos (mais de 45 s) ou em 429. Agora o raciocínio vai
desligado e, se um modelo não responde em 15 s, o próximo começa ao lado; vale a primeira resposta boa.
Custo: um pedido lento pode gastar até 3 dos 50 pedidos grátis do dia.
