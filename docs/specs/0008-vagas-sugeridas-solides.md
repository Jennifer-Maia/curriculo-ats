# Spec 0008 — Vagas sugeridas da Sólides

Status: feita · Data: 2026-12-04 · Base: spec [0006](0006-organizar-vagas.md) (abas de Minhas vagas)

## Problema

Achar vagas novas exige entrar em cada site todo dia. A Sólides tem um servidor MCP público
(`https://mcp.solides.com.br/ats/candidate`, sem login, só busca) que já devolve vagas estruturadas.

## Solução

Toda manhã o app busca sozinho vagas novas na Sólides e mostra na tela **Vagas sugeridas** (botão no Início).

| Regra | Valor (configurável depois) |
|---|---|
| Quando | todo dia às 8h (Brasília) |
| Termos | engenheiro de dados, analytics engineer, data engineer, databricks, pyspark |
| Filtros | só **remoto**; senioridade júnior e pleno |
| O que entra | só vaga que ainda não está no app (nem sugerida, nem descartada) |

Em **Vagas sugeridas**, cada vaga mostra cargo, empresa, contrato, data e uma **nota rápida**:

- **"Trazer para analisar"**: abre a Nova vaga já com o texto completo e o link; ao salvar, a sugestão
  some da lista e a vaga segue o fluxo de hoje (nota ATS, adaptar CV etc.).
- **"Não dá match"**: some da lista e não volta mais.
- **"Abrir na Sólides"**: link da vaga.

## Nota rápida (sem IA)

Das tecnologias de dados que a vaga cita (lista fixa: SQL, PySpark, Databricks, Azure, Data Factory…),
quantas aparecem no CV base (0–100), mostrando as que faltam. Serve só para
ordenar a lista. **Não usa IA** e não conta no limite diário; a nota ATS de verdade continua sendo a da
análise, feita só quando a vaga é trazida.

## Como funciona por dentro

- Nova Edge Function `buscar-sugestoes`: chama o MCP da Sólides (`buscar_vagas_por_perfil`, depois
  `detalhar_vaga` só para as novas) e grava no catálogo `vagas_solides`. Como são vagas **públicas**,
  o catálogo é comum: logado só lê, só a função grava (chave de serviço).
- O que cada pessoa fez fica em `vagas_solides_decisoes` (`trazida`/`descartada`), com RLS de dono.
- A nota rápida é calculada no app (o CV base não sai do app para isso).
- Agendamento: `pg_cron` + `pg_net` do próprio Supabase (grátis) chama a função às 8h, com um segredo
  guardado no Vault (`supabase/agendar-sugestoes.sql`, rodado uma vez à mão).
- Botão **"Buscar agora"** na tela, para não depender só do horário.
- Nada de dado pessoal sai do app: para a Sólides vão só os termos de busca e os filtros.

## Fora desta spec

- Outras plataformas (LinkedIn, Pandapé, Abler, Totvs): não há MCP oficial para candidatos hoje (a Gupy ganhou um em dez/2026: ver spec [0009](0009-vagas-sugeridas-gupy.md)); os do LinkedIn são de terceiros e usam a sessão da conta (risco de bloqueio).
- Aviso no celular (notificação) quando chegar vaga nova.
- Editar termos e filtros pela tela (por ora ficam numa configuração no código).

## Riscos

- A Sólides pode mudar ou desligar o MCP. A função responde erro claro e a aba mostra "não consegui
  buscar hoje"; o resto do app não é afetado.

## Critérios de aceite

1. Vaga já sugerida, trazida ou descartada não aparece de novo (teste).
2. Só entram vagas remotas, júnior/pleno (teste com resposta simulada da Sólides).
3. "Trazer para analisar" cria a vaga com a descrição completa e ela cai na aba Analisar (teste).
4. "Não dá match" tira da lista para sempre (teste).
5. A nota rápida ordena a lista da maior para a menor (teste).
6. Rodando no Supabase, às 8h aparecem as vagas novas do dia (conferir no uso real).
