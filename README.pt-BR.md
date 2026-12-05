# Estagionauta

[English version](README.md)

Aplicação web para estudantes brasileiros que procuram estágio. Reúne análise de currículo, treino de entrevista com IA, diretório de agências de integração, quadro de candidaturas e calculadora do recesso remunerado previsto na Lei do Estágio (Lei 11.788/2008).

No ar em [estagionauta.com.br](https://estagionauta.com.br).

## Telas

| Desktop | Celular |
|---|---|
| ![Página inicial no desktop](docs/screenshots/home-desktop.png) | <img src="docs/screenshots/home-mobile.png" alt="Página inicial no celular" width="260"> |
| ![Diretório de agências no desktop](docs/screenshots/agencies-desktop.png) | <img src="docs/screenshots/agencies-mobile.png" alt="Diretório de agências no celular" width="260"> |
| ![Calculadora de recesso no desktop](docs/screenshots/recess-calculator-desktop.png) | <img src="docs/screenshots/recess-calculator-mobile.png" alt="Calculadora de recesso no celular" width="260"> |
| ![Preços no desktop](docs/screenshots/pricing-desktop.png) | <img src="docs/screenshots/pricing-mobile.png" alt="Preços no celular" width="260"> |

## O que faz

- **Análise de currículo**: envio do PDF, vaga alvo opcional e retorno estruturado da IA.
- **Gerador de currículo** a partir dos dados do perfil.
- **Simulador de entrevistas**: texto e voz, com relatório no final.
- **Rover**: assistente com chamada de ferramentas no servidor (perfil, créditos, candidaturas, lembretes, agências, cupons).
- **Diretório de agências**: busca por estado, cidade e tipo, com avaliações moderadas.
- **Candidaturas**: quadro Kanban com lembretes.
- **Calculadora de recesso**.
- **Créditos**: compra pelo Stripe Checkout, além de cupons e indicação. Também é possível cadastrar uma chave própria do Gemini ou da OpenAI.
- **Área administrativa**: moderação e operação.

A mesma API é exposta a assistentes de IA pelo [estagionauta-mcp](https://github.com/paulpessoa/estagionauta-mcp).

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, React Router |
| API | Hono em Node, TypeScript, Zod |
| Dados e autenticação | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| IA | Gemini pelo endpoint compatível com OpenAI, com OpenAI e Groq como reserva |
| Pagamento e e-mail | Stripe, Brevo |
| Hospedagem | Vercel (frontend) e Render (API, ver `render.yaml`) |
| Testes e CI | Vitest (API), Playwright (ponta a ponta), GitHub Actions |

Arquitetura, decisões e limites conhecidos (em inglês): [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md).

## Como rodar

Requisitos: Node 22, um projeto no Supabase, chave da API do Gemini e chaves de teste do Stripe.

```bash
git clone https://github.com/paulpessoa/estagionauta.git
cd estagionauta
npm install
npm --prefix api install

cp .env.example .env
cp api/.env.example api/.env
```

Preencha os dois arquivos. Em `api/.env`, use `CLIENT_URL=http://localhost:8080` (porta do Vite). Aplique as migrações de `supabase/migrations/` no seu projeto com a CLI do Supabase (`supabase link` e depois `supabase db push`).

```bash
npm run dev                # frontend, http://localhost:8080
npm --prefix api run dev   # API, http://localhost:3001
```

Verificações:

```bash
npm run lint && npm run typecheck && npm run build
npm --prefix api run build && npm --prefix api test
npm run test:e2e           # exige um usuário de teste real, em .env.test
```

Os testes da API usam mocks, mas exigem as variáveis de ambiente; `.github/workflows/ci.yml` traz valores fictícios que servem.

## Estrutura

```
src/        frontend
api/        API em Hono (rotas, serviços, ferramentas do Rover, testes)
shared/     tipos TypeScript usados pelos dois lados
supabase/   migrações
docs/       desenho do sistema, design system, notas de e-mail e Stripe
```

## Estado

O produto está no ar. A API roda no plano gratuito do Render, então a primeira requisição depois de um tempo parado pode levar dezenas de segundos; o frontend espera por ela.

Próximos passos:

1. Extrair o texto do PDF antes de enviar ao modelo.
2. Tornar o resgate de cupom atômico no banco.
3. Resolver os avisos restantes de `react-hooks/exhaustive-deps`.
4. Planejar as atualizações de versão maior (Vite, React, React Router, Zod, Vitest).
