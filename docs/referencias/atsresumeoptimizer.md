# Referência: ATS Resume Optimizer (Diego Haefliger)

Repo: <https://github.com/DiegoHaefliger/atsresumeoptimizer> — Java/Spring + React, app desktop local.

**Licença: PolyForm Noncommercial.** Não copiamos código dele. Usamos só como inspiração de funcionalidades.
O clone local foi removido em 2026-11-28 (os submódulos `backend` e `front` nem tinham sido baixados).

## Funcionalidades que valem como ideia

| Funcionalidade | Como ele faz | Nota para o nosso |
|---|---|---|
| Currículo base | Importa PDF/DOCX (até 2 MB), edita | Queremos o mesmo |
| Vagas | Cola a descrição da vaga (sem scraping de URL) | Começar assim; no celular, "compartilhar com o app" |
| Análise ATS | Nota de aderência + achados por severidade, ortografia, semântica | Igual ao score do JobStep |
| Reescrita com IA | Diff de bullets, destaca pontos da vaga, **checa que nada foi inventado** | Essencial: "adaptar sem mentir" |
| Exportar | PDF ou DOCX | Modelo simples/clássico BR |
| Processo seletivo | Etapas, histórico, contato, agenda | Nosso "onde me candidatei" |
| Assistente da vaga | Perguntas prováveis de entrevista, texto de apresentação | Depois do MVP |
| Chat recrutador | Chat com `@vaga` anexada, só leitura | Depois do MVP |
| Chaves de IA | Usuário traz a própria chave, guardada criptografada | Avaliar para segurança |

## O que ele não resolve para nós

- É desktop (instalador). Nós precisamos de **celular Android** + notebook.
