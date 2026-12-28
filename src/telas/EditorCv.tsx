import Campo from './Campo'
import type { Curso, Cv, Experiencia, Formacao, Projeto } from '../dominio/tipos'

type Props = { cv: Cv; aoMudar: (cv: Cv) => void }

const linhas = (texto: string) => texto.split('\n')

const EXPERIENCIA_VAZIA: Experiencia = { cargo: '', empresa: '', inicio: '', fim: null, bullets: [] }
const PROJETO_VAZIO: Projeto = { nome: '', link: '', bullets: [] }
const CURSO_VAZIO: Curso = { nome: '', instituicao: '', conclusao: '' }
const FORMACAO_VAZIA: Formacao = { curso: '', instituicao: '', conclusao: '' }

/** Formulário com todas as seções do CV, para conferir e corrigir o que a IA separou. */
export default function EditorCv({ cv, aoMudar }: Props) {
  const contato = (campo: keyof Cv['contato'], v: string) =>
    aoMudar({ ...cv, contato: { ...cv.contato, [campo]: v } })
  const experiencia = (i: number, mudanca: Partial<Experiencia>) =>
    aoMudar({ ...cv, experiencias: cv.experiencias.map((e, j) => (j === i ? { ...e, ...mudanca } : e)) })
  const formacao = (i: number, mudanca: Partial<Formacao>) =>
    aoMudar({ ...cv, formacao: cv.formacao.map((f, j) => (j === i ? { ...f, ...mudanca } : f)) })
  const projetos = cv.projetos ?? []
  const cursos = cv.cursos ?? []
  const projeto = (i: number, mudanca: Partial<Projeto>) =>
    aoMudar({ ...cv, projetos: projetos.map((p, j) => (j === i ? { ...p, ...mudanca } : p)) })
  const curso = (i: number, mudanca: Partial<Curso>) =>
    aoMudar({ ...cv, cursos: cursos.map((c, j) => (j === i ? { ...c, ...mudanca } : c)) })

  return (
    <div className="editor-cv">
      <fieldset>
        <legend>Contato</legend>
        <Campo rotulo="Nome" valor={cv.contato.nome} aoMudar={(v) => contato('nome', v)} />
        <Campo rotulo="Título profissional" dica="Engenheira de Dados" valor={cv.titulo ?? ''} aoMudar={(v) => aoMudar({ ...cv, titulo: v })} />
        <Campo rotulo="E-mail" valor={cv.contato.email} aoMudar={(v) => contato('email', v)} />
        <Campo rotulo="Telefone" valor={cv.contato.telefone} aoMudar={(v) => contato('telefone', v)} />
        <Campo rotulo="Local" valor={cv.contato.local} aoMudar={(v) => contato('local', v)} />
        <Campo rotulo="LinkedIn" valor={cv.contato.linkedin ?? ''} aoMudar={(v) => contato('linkedin', v)} />
        <Campo rotulo="GitHub" valor={cv.contato.github ?? ''} aoMudar={(v) => contato('github', v)} />
        <Campo rotulo="Portfólio" valor={cv.contato.portfolio ?? ''} aoMudar={(v) => contato('portfolio', v)} />
      </fieldset>

      <fieldset>
        <legend>Resumo</legend>
        <Campo rotulo="Resumo" valor={cv.resumo} multilinha aoMudar={(v) => aoMudar({ ...cv, resumo: v })} />
      </fieldset>

      <fieldset>
        <legend>Experiência</legend>
        {cv.experiencias.map((e, i) => (
          <div className="bloco" key={i}>
            <Campo rotulo="Cargo" valor={e.cargo} aoMudar={(v) => experiencia(i, { cargo: v })} />
            <Campo rotulo="Empresa" valor={e.empresa} aoMudar={(v) => experiencia(i, { empresa: v })} />
            <div className="linha-datas">
              <Campo rotulo="Início" dica="AAAA-MM" valor={e.inicio} aoMudar={(v) => experiencia(i, { inicio: v })} />
              <Campo
                rotulo="Fim (vazio = atual)"
                dica="AAAA-MM"
                valor={e.fim ?? ''}
                aoMudar={(v) => experiencia(i, { fim: v.trim() ? v : null })}
              />
            </div>
            <Campo
              rotulo="Conquistas (uma por linha)"
              valor={e.bullets.join('\n')}
              multilinha
              aoMudar={(v) => experiencia(i, { bullets: linhas(v) })}
            />
            <button
              type="button"
              className="botao-secundario"
              onClick={() => aoMudar({ ...cv, experiencias: cv.experiencias.filter((_, j) => j !== i) })}
            >
              Remover experiência
            </button>
          </div>
        ))}
        <button
          type="button"
          className="botao-secundario"
          onClick={() => aoMudar({ ...cv, experiencias: [...cv.experiencias, EXPERIENCIA_VAZIA] })}
        >
          Adicionar experiência
        </button>
      </fieldset>

      <fieldset>
        <legend>Projetos</legend>
        {projetos.map((p, i) => (
          <div className="bloco" key={i}>
            <Campo rotulo="Nome do projeto" valor={p.nome} aoMudar={(v) => projeto(i, { nome: v })} />
            <Campo rotulo="Link do projeto" valor={p.link ?? ''} aoMudar={(v) => projeto(i, { link: v })} />
            <Campo
              rotulo="O que fiz no projeto (um por linha)"
              valor={p.bullets.join('\n')}
              multilinha
              aoMudar={(v) => projeto(i, { bullets: linhas(v) })}
            />
            <button
              type="button"
              className="botao-secundario"
              onClick={() => aoMudar({ ...cv, projetos: projetos.filter((_, j) => j !== i) })}
            >
              Remover projeto
            </button>
          </div>
        ))}
        <button
          type="button"
          className="botao-secundario"
          onClick={() => aoMudar({ ...cv, projetos: [...projetos, PROJETO_VAZIO] })}
        >
          Adicionar projeto
        </button>
      </fieldset>

      <fieldset>
        <legend>Cursos e certificações</legend>
        {cursos.map((c, i) => (
          <div className="bloco" key={i}>
            <Campo rotulo="Nome do curso" valor={c.nome} aoMudar={(v) => curso(i, { nome: v })} />
            <Campo rotulo="Onde fiz" valor={c.instituicao} aoMudar={(v) => curso(i, { instituicao: v })} />
            <Campo rotulo="Data ou situação" valor={c.conclusao ?? ''} aoMudar={(v) => curso(i, { conclusao: v })} />
            <button
              type="button"
              className="botao-secundario"
              onClick={() => aoMudar({ ...cv, cursos: cursos.filter((_, j) => j !== i) })}
            >
              Remover curso
            </button>
          </div>
        ))}
        <button type="button" className="botao-secundario" onClick={() => aoMudar({ ...cv, cursos: [...cursos, CURSO_VAZIO] })}>
          Adicionar curso
        </button>
      </fieldset>

      <fieldset>
        <legend>Formação</legend>
        {cv.formacao.map((f, i) => (
          <div className="bloco" key={i}>
            <Campo rotulo="Curso" valor={f.curso} aoMudar={(v) => formacao(i, { curso: v })} />
            <Campo rotulo="Instituição" valor={f.instituicao} aoMudar={(v) => formacao(i, { instituicao: v })} />
            <Campo rotulo="Conclusão" valor={f.conclusao ?? ''} aoMudar={(v) => formacao(i, { conclusao: v })} />
            <button
              type="button"
              className="botao-secundario"
              onClick={() => aoMudar({ ...cv, formacao: cv.formacao.filter((_, j) => j !== i) })}
            >
              Remover formação
            </button>
          </div>
        ))}
        <button
          type="button"
          className="botao-secundario"
          onClick={() => aoMudar({ ...cv, formacao: [...cv.formacao, FORMACAO_VAZIA] })}
        >
          Adicionar formação
        </button>
      </fieldset>

      <fieldset>
        <legend>Habilidades e idiomas</legend>
        <Campo
          rotulo="Habilidades (uma por linha)"
          valor={cv.habilidades.join('\n')}
          multilinha
          aoMudar={(v) => aoMudar({ ...cv, habilidades: linhas(v) })}
        />
        <Campo
          rotulo="Idiomas (um por linha)"
          valor={(cv.idiomas ?? []).join('\n')}
          multilinha
          aoMudar={(v) => aoMudar({ ...cv, idiomas: linhas(v) })}
        />
      </fieldset>
    </div>
  )
}
