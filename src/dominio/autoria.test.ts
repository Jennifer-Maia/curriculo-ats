import { describe, expect, it } from 'vitest'
import { autoriaExagerada, ehEmEquipe } from './autoria'
import { aplicarRespostas } from './confirmar'
import { prepararSugestoes } from './adaptar'
import type { Cv } from './tipos'

const cv: Cv = {
  contato: { nome: 'Ana', email: '', telefone: '', local: '' },
  resumo: '',
  experiencias: [
    {
      cargo: 'Analytics Engineer',
      empresa: 'W',
      inicio: '2025-05',
      fim: null,
      bullets: [
        'Ajudei a estruturar a área de Analytics Engineering, definindo padrões de arquitetura de dados, modelagem dimensional, versionamento com Git e documentação.',
        'Participei da migração de 52% dos relatórios legados para o Databricks em cerca de um ano.',
        'Reduzi a atualização de um relatório crítico de mais de 2h, com falhas frequentes, para 30 minutos.',
        'Modelei e estruturei cerca de 157 tabelas Gold utilizando modelagem dimensional.',
        'Migrei, com BI e Engenharia, 42 tabelas de relatórios essenciais em duas semanas.',
      ],
    },
  ],
  formacao: [],
  habilidades: [],
}
const bullets = cv.experiencias[0].bullets

describe('autoriaExagerada', () => {
  it('caso real do resumo: só acusa o que foi em equipe', () => {
    const resumo =
      'Na W, estruturei a área de Analytics Engineering, modelei 157 tabelas Gold e reduzi o tempo de atualização de relatórios críticos de 2h para 30 min.'
    expect(autoriaExagerada(cv, '', resumo)).toEqual(['autoria só sua em “estruturei a área de Analytics Engineering”'])
  })

  it.each([
    [0, 'Estruturei a área de Analytics Engineering'],
    [0, 'Responsável pela estruturação da área de Analytics Engineering'],
    [1, 'Migrei 52% dos relatórios legados para o Databricks'],
    [4, 'Migrei 42 tabelas de relatórios essenciais em duas semanas'],
  ])('bullet %i perde a equipe: %s', (i, depois) => expect(autoriaExagerada(cv, bullets[i], depois)).toHaveLength(1))

  it.each([
    [0, 'Colaborei na estruturação da área de Analytics Engineering'],
    [1, 'Participei da migração de 52% dos relatórios para Databricks'],
    [2, 'Reduzi um relatório crítico de 2h para 30 minutos'],
    [3, 'Modelei 157 tabelas Gold com modelagem dimensional'],
    [4, 'Migrei, em conjunto com BI e Engenharia, 42 tabelas'],
  ])('bullet %i honesto passa: %s', (i, depois) => expect(autoriaExagerada(cv, bullets[i], depois)).toEqual([]))

  it('dar apoio a alunos não é o mesmo que dividir a autoria', () => {
    expect(ehEmEquipe('Apoio aos alunos da trilha Databricks')).toBe(false)
  })
})

it('"Fiz sozinha" libera o texto; "Foi em equipe" continua exigindo a equipe', () => {
  const [s] = prepararSugestoes(cv, '', [
    { alvo: { tipo: 'bullet', experiencia: 0, bullet: 0 }, depois: 'Estruturei a área de Analytics Engineering', motivo: '', ganho: 0 },
  ])
  expect(s.estado).toBe('bloqueada')
  const com = (nivel: 'sim' | 'nao', texto: string) => aplicarRespostas(cv, '', s, { [s.faltando[0]]: { nivel, detalhe: '' } }, texto).estado
  expect(com('sim', 'Estruturei a área de Analytics Engineering')).toBe('pendente')
  expect(com('nao', 'Estruturei a área de Analytics Engineering')).toBe('bloqueada')
  expect(com('nao', 'Ajudei a estruturar a área de Analytics Engineering')).toBe('pendente')
})
