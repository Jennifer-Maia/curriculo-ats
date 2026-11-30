import { useId } from 'react'
import type { Cv, Experiencia, Formacao } from '../dominio/tipos'

type Props = { cv: Cv; aoMudar: (cv: Cv) => void }

function Campo(props: {
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  multilinha?: boolean
  dica?: string
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{props.rotulo}</label>
      {props.multilinha ? (
        <textarea id={id} value={props.valor} rows={4} onChange={(e) => props.aoMudar(e.target.value)} />
      ) : (
        <input id={id} value={props.valor} placeholder={props.dica} onChange={(e) => props.aoMudar(e.target.value)} />
      )}
    </div>
  )
}

const linhas = (texto: string) => texto.split('\n')

const EXPERIENCIA_VAZIA: Experiencia = { cargo: '', empresa: '', inicio: '', fim: null, bullets: [] }
const FORMACAO_VAZIA: Formacao = { curso: '', instituicao: '', conclusao: '' }

/** Formulário com todas as seções do CV, para conferir e corrigir o que a IA separou. */
export default function EditorCv({ cv, aoMudar }: Props) {
  const contato = (campo: keyof Cv['contato'], v: string) =>
    aoMudar({ ...cv, contato: { ...cv.contato, [campo]: v } })
  const experiencia = (i: number, mudanca: Partial<Experiencia>) =>
    aoMudar({ ...cv, experiencias: cv.experiencias.map((e, j) => (j === i ? { ...e, ...mudanca } : e)) })
  const formacao = (i: number, mudanca: Partial<Formacao>) =>
    aoMudar({ ...cv, formacao: cv.formacao.map((f, j) => (j === i ? { ...f, ...mudanca } : f)) })

  return (
    <div className="editor-cv">
      <fieldset>
        <legend>Contato</legend>
        <Campo rotulo="Nome" valor={cv.contato.nome} aoMudar={(v) => contato('nome', v)} />
        <Campo rotulo="E-mail" valor={cv.contato.email} aoMudar={(v) => contato('email', v)} />
        <Campo rotulo="Telefone" valor={cv.contato.telefone} aoMudar={(v) => contato('telefone', v)} />
        <Campo rotulo="Local" valor={cv.contato.local} aoMudar={(v) => contato('local', v)} />
        <Campo rotulo="LinkedIn" valor={cv.contato.linkedin ?? ''} aoMudar={(v) => contato('linkedin', v)} />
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
