// Landing pages por momento de quem procura estágio (/estagio/<slug>). Uma entrada por página.
// Este arquivo também é lido no build (scripts/landing-meta.ts): sem imports com "@/" e sem React.
// Preços e custos conferidos em src/pages/Precos.tsx e api/src/routes. Se mudarem lá, mude aqui.

export interface Landing {
  slug: 'curriculo' | 'entrevista'
  path: string
  title: string
  description: string
  /** até 7 palavras */
  h1: string
  tagline: string
  cta: string
  /** rota da ferramenta, para onde a pessoa vai depois do login */
  tool: string
  photoAlt: string
  productTitle: string
  steps: [string, string, string]
  /** custo da ferramenta, mostrado no bloco de preço */
  cost: string
  faq: { q: string; a: string }[]
}

export const PACKS = 'Depois, 30 créditos por R$ 5,97 ou 90 por R$ 14,97. Sem assinatura.'

export const landings: Landing[] = [
  {
    slug: 'curriculo',
    path: '/estagio/curriculo',
    title: 'Análise de currículo para estágio com IA | Estagionauta',
    description:
      'Envie o PDF e veja a nota, os pontos fortes e o que melhorar antes de se candidatar. 5 créditos grátis no cadastro.',
    h1: 'Seu currículo está pronto para enviar?',
    tagline: 'A IA lê e mostra o que melhorar, mesmo sem experiência.',
    cta: 'Analisar meu currículo',
    tool: '/analises/new',
    photoAlt: 'Mesa de estudante com folhas, marca-texto e uma caneca índigo',
    productTitle: 'Nota e o que ajustar',
    steps: ['Crie a conta', 'Preencha e envie', 'Veja a nota'],
    cost: 'Uma análise usa 3 créditos.',
    faq: [
      {
        q: 'Não tenho experiência. Adianta?',
        a: 'Adianta. A análise considera projeto da faculdade, voluntariado, trabalho informal e curso técnico, e sugere como escrever cada um.',
      },
      {
        q: 'O que acontece com meu currículo?',
        a: 'Ele é enviado para a IA (Google, OpenAI ou Groq) gerar a análise, que fica no seu histórico e você pode excluir.',
      },
      {
        q: 'Vou precisar pagar?',
        a: 'Não para começar. Os 5 créditos do cadastro pagam uma análise e ainda sobram 2.',
      },
    ],
  },
  {
    slug: 'entrevista',
    path: '/estagio/entrevista',
    title: 'Simulador de entrevista de estágio com IA | Estagionauta',
    description:
      'Treine a entrevista de estágio por texto ou voz e receba nota e feedback da IA no final. 5 créditos grátis no cadastro.',
    h1: 'Treine antes da entrevista de estágio',
    tagline: 'Responda por texto ou voz e veja onde melhorar.',
    cta: 'Treinar entrevista',
    tool: '/simulador-entrevistas',
    photoAlt: 'Mesa de estudante com fone, caderno, relógio e uma caneca índigo',
    productTitle: 'Pergunta, resposta e feedback no final',
    steps: ['Crie a conta', 'Diga a vaga', 'Responda'],
    cost: 'Uma simulação usa 1 crédito.',
    faq: [
      {
        q: 'Posso responder falando?',
        a: 'Pode, se o navegador reconhecer voz e você permitir o microfone. Se preferir, escreva.',
      },
      {
        q: 'Tem uma pessoa do outro lado?',
        a: 'Não. Quem pergunta e dá o feedback é uma IA.',
      },
      {
        q: 'Vou precisar pagar?',
        a: 'Não para começar. Os 5 créditos do cadastro dão para 5 simulações.',
      },
    ],
  },
]
