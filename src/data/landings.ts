// Landing pages por momento de quem procura estágio (/estagio/<slug>). Uma entrada por página.
// Este arquivo também é lido no build (scripts/landing-meta.ts): sem imports com "@/" e sem React.
// Preços e custos conferidos em src/pages/Precos.tsx e api/src/routes. Se mudarem lá, mude aqui.

export interface Landing {
  slug: 'curriculo' | 'entrevista' | 'recesso' | 'agencias'
  /** ferramenta aberta: o CTA vai direto para ela, sem cadastro */
  open?: boolean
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
  /** custo da ferramenta, ou o que há de graça, no bloco de preço */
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
  {
    slug: 'recesso',
    path: '/estagio/recesso',
    open: true,
    title: 'Calculadora de recesso de estágio grátis | Estagionauta',
    description:
      'Informe as datas e a bolsa e veja uma estimativa dos dias de recesso do seu estágio, pela Lei 11.788/2008. Grátis e sem cadastro.',
    h1: 'Quantos dias de recesso você tem?',
    tagline: 'Informe as datas e a bolsa e veja a estimativa.',
    cta: 'Calcular meu recesso',
    tool: '/calculadora',
    photoAlt: 'Mesa de estudante com calendário, óculos de sol, caderno e uma caneca índigo',
    productTitle: 'Do contrato aos dias',
    steps: ['Informe as datas', 'Informe a bolsa', 'Veja a estimativa'],
    cost: 'A calculadora é aberta. Só o comentário opcional da IA pede conta e usa 1 crédito.',
    faq: [
      {
        q: 'Tenho recesso antes de um ano de estágio?',
        a: 'Tem, proporcional ao tempo de estágio. Com um ano ou mais, a Lei 11.788 garante 30 dias.',
      },
      {
        q: 'O recesso é pago?',
        a: 'É remunerado quando o estágio tem bolsa ou outra contraprestação: você descansa e continua recebendo.',
      },
      {
        q: 'O resultado vale como cálculo oficial?',
        a: 'Não. É uma estimativa. Confira as datas no seu termo de compromisso e fale com a instituição de ensino.',
      },
    ],
  },
  {
    slug: 'agencias',
    path: '/estagio/agencias',
    open: true,
    title: 'Agências de estágio por cidade | Estagionauta',
    description:
      'Procure agências integradoras de estágio por cidade e veja endereço e contatos para falar direto com elas. Grátis e sem cadastro.',
    h1: 'Não sabe onde procurar estágio?',
    tagline: 'Veja as agências da sua cidade e fale direto.',
    cta: 'Ver agências',
    tool: '/agencias',
    photoAlt: 'Mesa de estudante com mapa, alfinetes, pasta e uma caneca índigo',
    productTitle: 'Uma agência, todos os contatos',
    steps: ['Busque a cidade', 'Escolha a agência', 'Fale direto'],
    cost: 'Ver o diretório é grátis. Para avaliar uma agência, é preciso ter conta.',
    faq: [
      {
        q: 'O que é agência de integração?',
        a: 'É quem faz a ponte entre estudante, instituição de ensino e a empresa que oferece estágio.',
      },
      {
        q: 'Tem vaga aqui no site?',
        a: 'Não. O diretório mostra agências e contatos. As vagas e a inscrição são com cada uma.',
      },
      {
        q: 'Preciso pagar ou me cadastrar?',
        a: 'Para ver o diretório, não.',
      },
    ],
  },
]
