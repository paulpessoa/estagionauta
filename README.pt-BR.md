[English](README.md) | **Português**

<p align="center">
  <img src="public/logo.png" alt="Logo do Estagionauta" height="72" />
</p>

# Estagionauta

> **Sua missão rumo ao estágio ideal.** Um kit de carreira com IA para estudantes universitários e de cursos técnicos no Brasil: análise de currículo, simulação de entrevistas, controle de candidaturas, ferramentas da Lei do Estágio e um agente ("Rover") que executa ações na sua conta.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Checkout-635BFF?logo=stripe&logoColor=white)

**No ar:** [estagionauta.com.br](https://estagionauta.com.br)

## Telas

| Desktop | Celular |
|---|---|
| ![Página inicial no desktop](docs/screenshots/home-desktop.png) | <img src="docs/screenshots/home-mobile.png" alt="Página inicial no celular" width="260"> |
| ![Diretório de agências no desktop](docs/screenshots/agencies-desktop.png) | <img src="docs/screenshots/agencies-mobile.png" alt="Diretório de agências no celular" width="260"> |
| ![Calculadora de recesso no desktop](docs/screenshots/recess-calculator-desktop.png) | <img src="docs/screenshots/recess-calculator-mobile.png" alt="Calculadora de recesso no celular" width="260"> |
| ![Preços no desktop](docs/screenshots/pricing-desktop.png) | <img src="docs/screenshots/pricing-mobile.png" alt="Preços no celular" width="260"> |

## Sobre / Problema

Quem procura o primeiro estágio costuma ter pouca experiência formal, nenhum retorno sobre o currículo, nenhuma prática de entrevista e muitas dúvidas sobre os próprios direitos na Lei do Estágio (Lei nº 11.788/2008). O Estagionauta reúne as ferramentas dessa jornada em um só produto:

- análise de currículo com IA pensada para estudantes (valoriza explicitamente projetos acadêmicos, voluntariado, trabalhos informais e cursos técnicos);
- simulador de entrevistas com voz;
- Kanban para acompanhar candidaturas;
- diretório público de agências integradoras com avaliações de estudantes;
- calculadora de recesso remunerado com base na Lei do Estágio;
- **Rover**, um assistente com *tool calling* que consulta créditos, resgata cupons, cria candidaturas, inicia entrevistas e mais, direto de uma gaveta de chat.

O produto funciona com créditos (bônus de boas-vindas, cupons, indicações e compras via Stripe). O usuário também pode **usar a própria chave Gemini/OpenAI (BYOK)** e deixar de consumir créditos.

## Funcionalidades

| Funcionalidade | O que faz | Onde está no código |
|---|---|---|
| Análise de currículo com IA | Upload de PDF + questionário curto; retorna pontos fortes, áreas de melhoria, recomendações e três notas de 0 a 100 em JSON. Custa 3 créditos, cobrados só depois que a IA responde; se a IA falhar, usa uma análise heurística de fallback sem custo. O resultado pode ser exportado em PDF. | `src/pages/Analisecurriculo.tsx`, `api/src/routes/analysis.routes.ts`, `api/src/services/openai.service.ts` |
| Simulador de entrevistas | Escolha vaga, empresa/agência e tipo de entrevistador; responda por texto ou voz (Web Speech API). As perguntas são lidas em voz alta via OpenAI TTS, com cache no Supabase Storage. Feedback final gerado por IA. Custa 1 crédito. | `src/pages/SimuladorEntrevistas.tsx`, `api/src/routes/simulator.routes.ts` |
| Assistente Rover | Gaveta de chat (texto ou voz) com um loop de *tool calling* sobre 34 ferramentas no servidor (perfil, créditos, cupons, indicações, Kanban, lembretes, agências, recesso, navegação). Renderiza blocos `<rover-card>` e invalida o cache do React Query após as ações. | `src/components/rover/RoverDrawer.tsx`, `api/src/routes/rover.routes.ts`, `api/src/tools/` |
| Kanban de candidaturas | Quadro com arrastar e soltar, status de "interessado" a "contratado", lembretes, estatísticas e visão em tabela. | `src/pages/KanbanCandidaturas.tsx`, `api/src/routes/kanban.routes.ts` |
| Diretório de agências | Lista pública e mapa (Google Maps) de agências de estágio, filtros por estado/cidade/tipo, avaliações moderadas, formulário de cadastro de agência. | `src/pages/Agencias.tsx`, `src/components/agency/`, `api/src/routes/agencies.routes.ts` |
| Calculadora de recesso | Dias e valor proporcionais de recesso a partir das datas e da bolsa, com comentário opcional da IA (1 crédito). | `src/pages/CalculadoraRecesso.tsx`, `api/src/tools/calculate_recess.ts` |
| Créditos e pagamentos | Bônus de boas-vindas, cupons validados no servidor contra a tabela `coupons`, pacotes no Stripe Checkout ("Cosmonauta" 30 créditos, "Astronauta" 90 créditos), expiração FIFO tratada em SQL. | `api/src/routes/stripe.routes.ts`, `api/src/routes/credits.routes.ts`, `supabase/migrations/` |
| Indicações e recompensas | Links de indicação (`/r/:code`), convites por e-mail via Brevo, bônus de indicação com teto, tarefas resgatáveis. | `api/src/routes/referral.routes.ts`, `api/src/routes/rewards.routes.ts` |
| BYOK | O usuário salva as próprias chaves Gemini/OpenAI; elas são cifradas com AES-256-GCM no servidor e nunca voltam ao navegador. | `api/src/services/crypto.service.ts`, `api/src/routes/user.routes.ts` |
| Admin | Estatísticas, usuários, papéis, ajuste de créditos, logs/respostas de e-mail, moderação de agências, importador de usuários (Jotform / outro projeto Supabase). | `src/pages/Admin.tsx`, `api/src/routes/admin.routes.ts` |
| Integração MCP | Um [servidor Model Context Protocol](https://github.com/paulpessoa/estagionauta-mcp) separado permite que Claude Desktop, Cursor ou Gemini consultem o Kanban, créditos e cupons do usuário por esta API. | `api/src/routes/agencies.routes.ts` (rota pública usada pelo MCP) |

## Stack

| Camada | Tecnologia | Por quê |
|---|---|---|
| Frontend | React 18, Vite 5, TypeScript | Dev server e builds rápidos; rotas com lazy loading (`src/route.ts`) e chunks de vendor manuais (`vite.config.ts`). |
| UI | Tailwind CSS 3, shadcn/ui (Radix), Lucide, Framer Motion, Sonner | Primitivos acessíveis com controle total de estilo. Veja o [design system](docs/design-system.pt-BR.md). |
| Estado do servidor | TanStack React Query 5 | Cache e invalidação por domínio disparada pelas ferramentas do Rover (`src/lib/queryKeys.ts`). |
| Formulários e validação | React Hook Form, Zod | Mesma biblioteca de validação no cliente e no servidor. |
| Backend | Hono 4 em Node (`@hono/node-server`), validador Zod | Camada HTTP pequena e TypeScript-first; roda em um único container. |
| Banco e autenticação | Supabase (Postgres, RLS, Auth, Storage) | Auth (senha, magic link, Google, LinkedIn), row-level security e funções SQL para a lógica de créditos. |
| IA | Gemini pelo endpoint compatível com OpenAI, OpenAI (`gpt-4o-mini`, `tts-1`, moderação), Groq | Um único SDK (`openai`) para todos os provedores, com cadeias de fallback. |
| Pagamentos | Stripe Checkout + webhooks | Checkout hospedado; créditos concedidos apenas pelo webhook assinado. |
| E-mail | API HTTP da Brevo | Convites de indicação e respostas do admin, registrados em `email_logs`. |
| Gráficos / PDF | Recharts, Chart.js, jsPDF, html2canvas | Dashboards e exportação do resultado (bibliotecas de PDF isoladas em chunk lazy). |
| Testes | Vitest (API), Playwright (E2E) | Testes unitários de ferramentas do Rover, BYOK e indicações; fluxos de navegador para login, simulador, admin e Rover por voz. |
| CI / Deploy | GitHub Actions, Vercel (frontend), blueprint do Render ou Dockerfile (API) | Lint + typecheck + build no frontend; build + testes na API. |

## Arquitetura

```mermaid
flowchart LR
    U["Estudante (navegador)"] --> FE["SPA React (Vercel)"]
    FE -->|"supabase-js + RLS"| SB[("Supabase: Auth, Postgres, Storage")]
    FE -->|"REST + JWT Bearer"| API["API Hono (Node)"]
    API -->|"service role"| SB
    API --> AI["Gemini / OpenAI / Groq"]
    API --> ST["Stripe"]
    ST -->|"webhook assinado"| API
    API --> BR["Brevo"]
    MCP["estagionauta-mcp (outro repo)"] -->|"REST + JWT"| API
```

A SPA fala direto com o Supabase para autenticação e leituras protegidas por RLS, e com a API Hono para tudo que envolve segredos, créditos, IA, pagamentos ou e-mail. Detalhes, fluxos de usuário, diagramas de sequência e modelo de dados estão em **[docs/architecture.pt-BR.md](docs/architecture.pt-BR.md)** e **[docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md)** (em inglês).

## Como rodar

### Pré-requisitos

- Node.js 20+ (o CI usa 20; o blueprint do Render e o Dockerfile usam 22)
- npm
- Um projeto Supabase (ou a [Supabase CLI](https://supabase.com/docs/guides/cli) para rodar local)
- Chaves de Gemini, Stripe (modo teste) e, opcionalmente, OpenAI, Groq, Brevo e Google Maps

### Instalação

```bash
# frontend (raiz do repo)
npm install

# backend
cd api && npm install && cd ..
```

### Variáveis de ambiente

Copie `.env.example` para `.env` (raiz) e `api/.env.example` para `api/.env`. Abaixo só os nomes; nunca faça commit de valores reais.

**Frontend (`.env`)**

| Variável | Obrigatória | Para quê |
|---|---|---|
| `VITE_SUPABASE_URL` | sim | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | sim | Chave pública anon do Supabase |
| `VITE_API_URL` | sim | URL base da API Hono (padrão `http://localhost:3001`) |
| `VITE_STRIPE_PUBLISHABLE_KEY` | opcional | Chave publicável do Stripe |
| `VITE_GOOGLE_MAPS_API_KEY` | opcional | Mapa e geocodificação das agências |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | só E2E | Login do Playwright (lido de `.env.test`) |

**Backend (`api/.env`)** — validado na inicialização com Zod em `api/src/config/env.ts`

| Variável | Obrigatória | Para quê |
|---|---|---|
| `PORT`, `NODE_ENV` | padrão | Porta (3001) e modo |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | sim | Cliente administrativo do Supabase |
| `GEMINI_API_KEY` | sim | Provedor de IA padrão |
| `OPENAI_API_KEY` | opcional | Modelo de fallback, moderação e TTS |
| `GROQ_API_KEY` | opcional | Fallback extra do Rover |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | sim | Checkout e verificação do webhook |
| `STRIPE_PRICE_ASTRONAUTA_ASSINATURA`, `STRIPE_PRICE_COSMONAUTA_ASSINATURA`, `STRIPE_PRICE_ASTRONAUTA_AVULSO`, `STRIPE_PRICE_COSMONAUTA_AVULSO` | sim | IDs de preço do Stripe (não estão no `api/.env.example`, mas o schema exige) |
| `STRIPE_PRICE_COMANDANTE_AVULSO`, `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL` | opcional | Preço extra e URLs de retorno |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | opcional | E-mail transacional |
| `BYOK_ENCRYPTION_KEY` | sim em produção | Segredo usado para derivar a chave AES-256-GCM das chaves dos usuários |
| `CLIENT_URL` | padrão | URL do frontend usada nos redirecionamentos do Stripe (use `http://localhost:8080` localmente) |
| `MENVO_*` | opcional | Importador do admin a partir de outro projeto Supabase / Jotform |

### Banco de dados

```bash
supabase start      # stack local (opcional)
supabase db push    # aplica supabase/migrations
```

### Executar

```bash
# terminal 1 – frontend em http://localhost:8080
npm run dev

# terminal 2 – API em http://localhost:3001
cd api && npm run dev
```

### Build

```bash
npm run build            # frontend → dist/
cd api && npm run build  # API → api/dist/
```

### Lint, typecheck e testes

```bash
npm run lint
npm run typecheck
cd api && npm run test   # Vitest (precisa das variáveis do api/.env.example)
npx playwright test      # E2E na raiz; frontend rodando e .env.test configurado
```

## Estrutura do projeto

```
estagionauta/
├── src/                    # SPA React
│   ├── pages/              # Páginas das rotas (Index, Dashboard, Analisecurriculo, SimuladorEntrevistas, Agencias, …)
│   ├── components/         # ui/ (shadcn), rover/, kanban/, agency/, layout/, modals/
│   ├── hooks/              # useAuth, useCredits, useUserProfile, helpers de geolocalização
│   ├── lib/                # apiClient (com wake-up do backend), queryKeys, stripe, rastreio de campanha
│   ├── integrations/       # Cliente Supabase e tipos gerados
│   └── route.ts            # Tabela de rotas lazy e wrappers de rota protegida
├── api/                    # Backend Hono
│   ├── src/routes/         # Rotas REST por domínio (analysis, simulator, rover, stripe, kanban, admin, …)
│   ├── src/tools/          # Ferramentas do Rover + registry (definições, executor, mapa de invalidação)
│   ├── src/services/       # Cliente de IA, criptografia (BYOK), antiabuso, cliente admin do Supabase
│   ├── src/middleware/     # Auth (JWT), admin, rate limit, logger estruturado
│   ├── src/tests/          # Specs do Vitest
│   └── scripts/            # Pipeline de dados de agências, scripts de Stripe/cupons/BYOK
├── shared/types/           # Tipos compartilhados entre front e back
├── supabase/migrations/    # Schema SQL, políticas RLS, funções de créditos
├── tests/                  # Specs E2E do Playwright
└── docs/                   # Arquitetura, system design, design system, capturas de tela, produto e guias
```

## Documentação

**Engenharia**
- [Arquitetura](docs/architecture.pt-BR.md) — componentes, fluxos, diagramas de sequência, modelo de dados, trade-offs
- [Desenho do sistema](docs/SYSTEM_DESIGN.md) — decisões de arquitetura e limites conhecidos (em inglês)
- [Design system](docs/design-system.pt-BR.md) — tokens, tipografia, componentes (baseado no [DESIGN.md](docs/DESIGN.md))
- [DESIGN.md](docs/DESIGN.md) — diretrizes originais de marca e visual
- [AGENTS.md](AGENTS.md) — convenções, regras de segurança e diário do projeto para agentes de IA
- [Configuração do Stripe](docs/STRIPE_SETUP.md) · [E-mail (Brevo)](docs/EMAIL.md)
- [Fluxos do Rover (HTML)](docs/rover_flows.html) · [Diagrama de sequência BYOK (HTML)](docs/byok_sequence_diagram.html)
- [Pipeline de dados de agências](api/scripts/agencies/README.md)
- [Plano de refatoração](docs/implementation_plan.md) · [Registro de tarefas](docs/task.md) · [Plano de próximos passos (HTML)](docs/PLANO_PROXIMOS_PASSOS.html)

**Notas de funcionalidades**
- [Análise de currículo](docs/README_ANALISE_CURRICULO.md) · [Kanban](docs/README_KANBAN.md) · [Currículo público](docs/README_CURRICULO_PUBLICO.md) · [Funcionalidades do currículo público](docs/README_FUNCIONALIDADES_CURRICULO.md)

**Produto e go-to-market**
- [Plano de negócios](docs/estrategia/plano-de-negocios.html) · [Plano de marketing](docs/estrategia/plano-de-marketing.html) · [Revisão de produto](docs/estrategia/revisao-de-produto.html) · [Kit de divulgação Recife](docs/DIVULGACAO_RECIFE.md)

## Roadmap

Conforme [docs/PLANO_PROXIMOS_PASSOS.html](docs/PLANO_PROXIMOS_PASSOS.html):

- [ ] Conferir/rotacionar a `BYOK_ENCRYPTION_KEY` em produção e re-cifrar as chaves salvas (`api/scripts/rotate_byok_key.cjs`)
- [ ] Rotacionar a chave do Google Maps e restringir por HTTP referrer
- [ ] Login OAuth no servidor MCP em vez de copiar o JWT manualmente
- [ ] Corrigir os avisos restantes de `react-hooks/exhaustive-deps` (useCallback ou migrar para React Query)
- [ ] Continuar reduzindo o bundle principal de vendor
- [ ] Primeira turma de testadores na Região Metropolitana do Recife ([kit de divulgação](docs/DIVULGACAO_RECIFE.md))

## Contribuição

1. Crie uma branch a partir da `main`.
2. Siga o [AGENTS.md](AGENTS.md): código em inglês, textos para o usuário em português, Zod em toda entrada da API, nenhum segredo com prefixo `VITE_`.
3. Escreva testes para novas rotas ou ferramentas do Rover.
4. Rode `npm run lint`, `npm run typecheck`, `npm run build` (raiz) e `npm run build && npm test` (em `api/`).

## Licença

Ainda não há arquivo de licença, então todos os direitos são reservados ao autor.

## Autor

**Paul Pessoa** — Frontend Engineer, Brasil
[GitHub](https://github.com/paulpessoa) · [LinkedIn](https://linkedin.com/in/paulmspessoa)
