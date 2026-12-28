# Spec 0018 — CV completo e adaptação segura

Status: implementada · Data: 2026-12-28

## Problema

O CV base não tinha onde guardar título, projetos, cursos, GitHub e portfólio: sumiam do PDF sem aviso.
Além disso, a adaptação podia errar de quatro jeitos:

1. Habilidade de até 3 letras (SQL, AWS, Git) citada como prova era descartada e virava "falta".
2. "Java" era aceito como prova por estar dentro de "JavaScript".
3. Se o CV base mudasse depois da adaptação, a sugestão antiga podia trocar o texto de outra empresa.
4. CV sem nada do que a vaga pede ainda tirava 50/100 nas regras.

## Solução

- Campos novos no CV (opcionais; CVs já salvos continuam abrindo) e no PDF. Experiência e projetos antes da formação.
- Importação: monitoria e voluntariado com período vão em Experiência; os endereços dos links do PDF são lidos.
- Aviso "Pode ter ficado de fora": linhas do texto importado que não estão em nenhuma seção.
- Projetos e cursos valem como prova de requisito; pedido de experiência profissional fica "parcial".
- Prova por palavra inteira; habilidade curta vale se for um item inteiro da lista.
- Sugestão só é aplicada se o "antes" ainda bate com o CV base. Habilidades esquecidas pela IA voltam para a lista.
  Número que sumiu na reescrita aparece como aviso.
- Pesos da nota: o que a vaga pede passa de 50 para 70 pontos.

## Fora

- Reescrever ou escolher projetos por vaga (hoje entram todos os do CV base).
- Links escondidos em DOCX.

## Publicar

Não precisa de migração (o CV é guardado em JSON). Publicar a função `ia` antes do site.
