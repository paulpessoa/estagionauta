[English](architecture.md) | **Português**

# Arquitetura

Este documento descreve como o Estagionauta é construído, com base no código deste repositório. Para instalação veja o [README](../README.pt-BR.md); para diretrizes visuais veja o [design system](design-system.pt-BR.md).

## 1. Contexto do sistema

O Estagionauta é um monorepo com três partes implantáveis:

- **`src/`** — SPA em React 18 + Vite, publicada na Vercel (`vercel.json` reescreve todas as rotas para a SPA).
- **`api/`** — API HTTP em Hono 4 sobre Node, implantável pelo blueprint do Render (`render.yaml`, plano free, health check `/api/health`) ou pelo `Dockerfile` multi-stage (Cloud Run aparece em `docs/implementation_plan.md`).
- **`supabase/`** — migrations SQL: tabelas, políticas RLS, triggers e funções de créditos.

`shared/types/` guarda tipos TypeScript importados pelos dois lados.

```mermaid
flowchart TD
    subgraph Client["Navegador"]
        SPA["SPA React (Vite)"]
        Rover["Gaveta do Rover"]
        Speech["Web Speech API (entrada de voz)"]
    end

    subgraph Backend["API Hono (Node)"]
        MW["Middlewares: logger, rate limit, CORS, auth JWT, admin"]
        Routes["Rotas: analysis, simulator, rover, kanban, credits, stripe, referral, rewards, user, admin, email, agencies"]
        Tools["Registry de ferramentas do Rover (34)"]
        AISvc["Serviço de IA com fallback de provedor"]
        Crypto["Criptografia BYOK (AES-256-GCM)"]
        Abuse["Serviço antiabuso (limites do Rover)"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth (senha, magic link, Google, LinkedIn)"]
        DB[("Postgres + RLS + funções SQL")]
        Storage[("Storage: avatares, logos de agências, cache de TTS")]
    end

    subgraph External["Serviços externos"]
        Gemini["Gemini (endpoint compatível com OpenAI)"]
        OpenAI["OpenAI: gpt-4o-mini, tts-1, moderação"]
        Groq["Groq"]
        Stripe["Stripe Checkout"]
        Brevo["API de e-mail Brevo"]
        Maps["Google Maps JS API"]
    end

    MCP["estagionauta-mcp (outro repo)"]

    SPA --> Auth
    SPA -->|"leituras protegidas por RLS"| DB
    SPA -->|"uploads"| Storage
    SPA -->|"REST + JWT Bearer"| MW
    Rover -->|"POST /api/rover/message"| MW
    Speech --> Rover
    SPA --> Maps
    MCP -->|"REST + JWT"| MW
    MW --> Routes
    Routes --> Tools
    Routes --> AISvc
    Tools --> AISvc
    Routes --> Crypto
    Routes --> Abuse
    Routes -->|"service role"| DB
    Routes --> Storage
    AISvc --> Gemini
    AISvc --> OpenAI
    AISvc --> Groq
    Routes --> Stripe
    Stripe -->|"checkout.session.completed"| Routes
    Routes --> Brevo
```

### Caminho de uma requisição

1. `src/lib/apiClient.ts` envia o token do Supabase como `Authorization: Bearer <jwt>`. Antes da primeira chamada ele espera o `/api/health` (até 90 s), porque o plano free do Render hiberna; o `BackendWakeup` também faz ping a cada 10 minutos enquanto a aba está aberta.
2. `api/src/app.ts` aplica o logger estruturado, um rate limiter em memória por IP (5 req / 10 min em `/api/email/send`, `/api/analysis/analyze` e `/api/simulator/start`; 100 req/min no padrão; desligado em development e test) e CORS com lista de origens permitidas.
3. `authMiddleware` valida o token com `supabaseAdmin.auth.getUser(token)` e guarda o usuário no contexto do Hono. `adminMiddleware` ainda confere `user_profiles.role` (`admin` ou `moderator`).
4. As rotas validam o corpo com `@hono/zod-validator` e usam o cliente Supabase com service role.

## 2. Principais fluxos de usuário

### 2.1 Análise de currículo

```mermaid
flowchart TD
    A["Estudante abre /analises/new"] --> B["Preenche o questionário e envia um PDF (até 5 MB)"]
    B --> C{"Campos obrigatórios preenchidos?"}
    C -->|"não"| B
    C -->|"sim"| D{"Tem 3 créditos? (checagem no cliente)"}
    D -->|"não"| P["Sugestão de compra em /precos"]
    D -->|"sim"| E["Navegador lê o PDF em base64"]
    E --> F["POST /api/analysis/analyze"]
    F --> G{"Usuário tem chave Gemini própria (BYOK)?"}
    G -->|"sim"| I["Chama o Gemini com a chave do usuário, 0 créditos"]
    G -->|"não"| H["RPC consume_credits (3 créditos)"]
    H -->|"saldo insuficiente"| X["402 Payment Required"]
    H -->|"ok"| J["Chama a IA com fallback de provedor"]
    I --> K{"Chamada de IA funcionou?"}
    J --> K
    K -->|"não"| L["Análise heurística de fallback (used_fallback = true)"]
    K -->|"sim"| M["JSON estruturado: pontos fortes, melhorias, recomendações, notas"]
    L --> N["Insert em curriculum_analysis"]
    M --> N
    N --> O["Redireciona para /analise/:id, exportação em PDF opcional"]
```

### 2.2 Simulador de entrevistas

```mermaid
flowchart TD
    A["Estudante abre /simulador-entrevistas"] --> B["Escolhe vaga, empresa ou agência e tipo de entrevistador"]
    B --> C["POST /api/simulator/start"]
    C --> D{"Chave BYOK?"}
    D -->|"não"| E["consume_credits (1 crédito)"]
    D -->|"sim"| F["Não consome créditos"]
    E --> G["IA gera a primeira pergunta, linha em interview_simulations"]
    F --> G
    G --> H["Pergunta falada via POST /api/simulator/tts"]
    H --> I["Estudante responde por texto ou voz (Web Speech API)"]
    I --> J["POST /api/simulator/:id/answer"]
    J --> K{"Chegou a 20 respostas?"}
    K -->|"não"| L["IA gera a próxima pergunta"]
    L --> H
    K -->|"sim"| M["IA gera o feedback, status completed"]
    I -->|"após 5 respostas, pode encerrar"| N["POST /api/simulator/:id/end"]
    N --> M
```

### 2.3 Compra de créditos

```mermaid
flowchart TD
    A["Estudante abre /precos ou pede ao Rover para comprar"] --> B["POST /api/stripe/checkout com planId"]
    B --> C["Servidor mapeia planId para price ID e créditos (cosmonauta 30, astronauta 90)"]
    C --> D["Sessão do Stripe Checkout com userId e créditos no metadata"]
    D --> E["Estudante paga no Stripe"]
    E --> F["Stripe chama POST /api/stripe/webhook"]
    F --> G{"Assinatura válida?"}
    G -->|"não"| H["400"]
    G -->|"sim"| I["RPC add_credits (idempotente por payment intent)"]
    I --> J["Compra com validade de 2 meses, bônus de indicação na primeira compra"]
    E --> K["Redireciona para /sucesso?session_id=..."]
    K --> L["POST /api/stripe/verify-session mostra o resumo"]
```

### 2.4 Conversa com o Rover

```mermaid
flowchart LR
    A["Estudante digita ou fala na gaveta do Rover"] --> B["POST /api/rover/message"]
    B --> C["Guardrails: limites antiabuso, regex de prompt injection, moderação, redação de PII"]
    C --> D["Loop de tool calling (até 5 rodadas)"]
    D --> E["Texto de resposta com blocos rover-card opcionais"]
    E --> F["Gaveta renderiza os cards e invalida domínios do React Query"]
```

## 3. Sequência: loop de tool calling do Rover

O fluxo mais elaborado do código (`api/src/routes/rover.routes.ts`, `api/src/tools/registry.ts`, `src/components/rover/RoverDrawer.tsx`).

```mermaid
sequenceDiagram
    autonumber
    participant U as Estudante
    participant FE as Gaveta do Rover
    participant API as API Hono
    participant DB as Supabase Postgres
    participant LLM as Provedores de LLM
    participant T as Registry de ferramentas

    U->>FE: Mensagem (texto ou voz transcrita)
    FE->>API: POST /api/rover/message com JWT Bearer
    API->>DB: Carrega e decifra chaves BYOK
    alt Sem chave própria
        API->>DB: checkAbuse (cooldown, 15 em 5 min, 30 por hora, 100 por dia)
    end
    API->>API: Checagem de prompt injection por regex
    opt OPENAI_API_KEY configurada
        API->>LLM: Moderação de conteúdo
    end
    API->>API: Redige CPF e números de cartão
    API->>DB: Salva a mensagem e carrega as últimas 20
    loop Até 5 rodadas
        API->>LLM: Chat completion com tools (Gemini do usuário, OpenAI do usuário, Gemini do sistema, OpenAI do sistema, Groq, nessa ordem)
        alt Modelo pede tool calls
            API->>DB: Salva tool_calls do assistente
            API->>T: executeRoverTool(name, args, userId)
            T->>DB: Lê ou grava dados do usuário
            T-->>API: Resultado em JSON
            API->>DB: Salva mensagem da ferramenta
            API->>API: Acumula domínios a invalidar
        else Resposta final
            API->>DB: Salva mensagem do assistente
        end
    end
    API-->>FE: Texto da resposta e lista invalidates
    FE->>FE: Renderiza texto e blocos rover-card
    FE->>FE: queryClient.invalidateQueries por domínio
```

Observações:
- Toda mensagem (usuário, tool call do assistente, resultado da ferramenta, resposta final) é gravada em `rover_messages`, então o histórico sobrevive a recarregamentos e pode ser reenviado ao modelo com o pareamento correto de `tool_call_id`. Quando a janela de 20 mensagens corta uma troca de ferramenta, o histórico passa a começar na primeira mensagem do usuário.
- Se o modelo devolver resposta vazia, é feita uma segunda chamada sem ferramentas; se o loop chegar a 5 rodadas, volta uma mensagem fixa.
- `toolInvalidations` liga cada ferramenta a domínios do React Query (`profile`, `credits`, `candidatures`, `referrals`, `agencies`), então a UI atualiza só o que o agente mudou.

## 4. Sequência: compra no Stripe

```mermaid
sequenceDiagram
    autonumber
    participant U as Estudante
    participant FE as SPA
    participant API as API Hono
    participant S as Stripe
    participant DB as Supabase Postgres

    U->>FE: Escolhe um pacote de créditos
    FE->>API: POST /api/stripe/checkout planId
    API->>S: Cria sessão de Checkout com metadata userId, planId, credits
    S-->>API: URL da sessão
    API-->>FE: url
    FE->>S: Redireciona para o checkout hospedado
    U->>S: Paga
    S->>API: POST /api/stripe/webhook com stripe-signature
    API->>API: constructEvent valida o corpo bruto
    API->>DB: rpc add_credits(user, credits, payment_intent)
    DB->>DB: Retorna cedo se o payment_intent já existe
    DB->>DB: Insere compra com validade de 2 meses, recalcula saldo, bônus de indicação
    API-->>S: 200 received
    S-->>FE: Redireciona para /sucesso?session_id
    FE->>API: POST /api/stripe/verify-session
    API->>S: Recupera a sessão
    API-->>FE: Plano, créditos, valor
```

## 5. Sequência: voz do entrevistador com cache

```mermaid
sequenceDiagram
    participant FE as Página do simulador
    participant API as API Hono
    participant ST as Supabase Storage
    participant OAI as OpenAI TTS

    FE->>API: POST /api/simulator/tts texto e voz
    API->>API: chave = sha256 de voz e texto
    API->>ST: Baixa simulator-audio/tts-cache/chave.mp3
    alt Cache hit
        ST-->>API: mp3
        API-->>FE: audio/mpeg com X-Cache HIT
    else Cache miss
        API->>OAI: audio.speech.create tts-1 (chave OpenAI do usuário primeiro, senão a da plataforma)
        OAI-->>API: mp3
        API-)ST: Upload do mp3 (fire and forget)
        API-->>FE: audio/mpeg
    end
```

## 6. Modelo de dados

Simplificado a partir de `supabase/migrations/` (só as tabelas principais; várias tabelas referenciam `auth.users(id)`, que é o mesmo UUID de `user_profiles.id`).

```mermaid
erDiagram
    USER_PROFILES {
        uuid id PK
        text email
        user_role role "student, agency, admin, moderator"
        int credits "saldo ativo em cache"
        text referral_code
        uuid referred_by FK
        text encrypted_gemini_key "mais iv e tag"
        text encrypted_openai_key "mais iv e tag"
    }
    CREDIT_TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        text type "purchase, usage, refund, bonus"
        int amount
        text stripe_payment_intent_id
        timestamptz expires_at
    }
    CURRICULUM_ANALYSIS {
        uuid id PK
        uuid user_id FK
        jsonb analysis_data
        analysis_status status
        bool used_fallback
        int credits_used
    }
    INTERVIEW_SIMULATIONS {
        uuid id PK
        uuid user_id FK
        text job_title
        text interviewer_type
        text status "started, completed"
        jsonb messages
        jsonb feedback
        uuid agency_id FK
    }
    KANBAN_APPLICATIONS {
        uuid id PK
        uuid user_id FK
        text company
        text position
        text status
    }
    KANBAN_REMINDERS {
        uuid id PK
        uuid application_id FK
        text type
        timestamptz date
    }
    USER_REMINDERS {
        uuid id PK
        uuid user_id FK
        uuid candidatura_id FK
        timestamptz reminder_at
        text status
    }
    AGENCIES {
        uuid id PK
        text name
        text state
        text city
        agency_status status
        decimal rating
        uuid created_by FK
    }
    AGENCY_REVIEWS {
        uuid id PK
        uuid agency_id FK
        uuid user_id FK
        int rating
        text status
    }
    COUPONS {
        text code PK
        int credits
        int max_uses
        int used_count
    }
    COUPON_REDEMPTIONS {
        uuid id PK
        text coupon_code FK
        uuid user_id FK
    }
    REFERRAL_INVITES {
        uuid id PK
        uuid referrer_id FK
        text email
        text status
    }
    ROVER_MESSAGES {
        uuid id PK
        uuid user_id FK
        text role
        text content
        jsonb tool_calls
        text tool_call_id
    }
    ROVER_ABUSE_LOGS {
        uuid id PK
        uuid user_id FK
        text ip_address
        text action
    }
    GENERATED_RESUMES {
        uuid id PK
        uuid user_id FK
        jsonb profile_data
        text content
    }
    USER_TASKS {
        uuid id PK
        uuid user_id FK
        text task_key
        bool claimed
    }

    USER_PROFILES ||--o{ CREDIT_TRANSACTIONS : "possui"
    USER_PROFILES ||--o{ CURRICULUM_ANALYSIS : "solicita"
    USER_PROFILES ||--o{ INTERVIEW_SIMULATIONS : "realiza"
    USER_PROFILES ||--o{ KANBAN_APPLICATIONS : "acompanha"
    KANBAN_APPLICATIONS ||--o{ KANBAN_REMINDERS : "tem"
    USER_PROFILES ||--o{ USER_REMINDERS : "cria"
    KANBAN_APPLICATIONS |o--o{ USER_REMINDERS : "ligado a"
    USER_PROFILES ||--o{ AGENCY_REVIEWS : "escreve"
    AGENCIES ||--o{ AGENCY_REVIEWS : "recebe"
    AGENCIES |o--o{ INTERVIEW_SIMULATIONS : "contexto de"
    COUPONS ||--o{ COUPON_REDEMPTIONS : "resgatado em"
    USER_PROFILES ||--o{ COUPON_REDEMPTIONS : "resgata"
    USER_PROFILES ||--o{ REFERRAL_INVITES : "envia"
    USER_PROFILES |o--o{ USER_PROFILES : "indicado por"
    USER_PROFILES ||--o{ ROVER_MESSAGES : "conversa"
    USER_PROFILES ||--o{ ROVER_ABUSE_LOGS : "registrado em"
    USER_PROFILES ||--o{ GENERATED_RESUMES : "gera"
    USER_PROFILES ||--o{ USER_TASKS : "conclui"
```

Outras tabelas: `agency_comments`, `agency_reports`, `comment_reactions`, `comment_reports`, `feedbacks`, `email_logs`, `admin_audit_logs`, `role_permissions`, `user_roles`, `analysis_screenshots`.

### Livro-razão de créditos

Os créditos são um ledger só de inserção em `credit_transactions`; `user_profiles.credits` é apenas cache.

- `get_active_credits(user)` percorre os depósitos em ordem cronológica, abate o uso total em FIFO e soma o que sobrou dos depósitos ainda válidos (bônus não expiram). Depois atualiza o cache.
- `consume_credits(user, amount, description)` confere o saldo ativo, insere uma linha `usage` e dispara a checagem do bônus de indicação na primeira atividade.
- `add_credits(...)` retorna cedo se o payment intent do Stripe já foi processado, insere uma linha `purchase` com validade de 2 meses e recompensa quem indicou na primeira compra do indicado.
- `reward_referrer_bonus` limita os bônus de indicação a 15 créditos por pessoa.
- Novos usuários ganham 5 créditos de boas-vindas pelo trigger `handle_new_user`.
- Um trigger `BEFORE UPDATE` em `user_profiles` (`check_user_profile_update`) impede usuários autenticados não-admin de alterar `role` ou qualquer coluna de créditos.

### Ciclo de vida do convite de indicação

```mermaid
stateDiagram-v2
    [*] --> pending : convite enviado por e-mail ou link
    pending --> registered : amigo se cadastra com o código
    registered --> active : amigo faz a primeira compra
    active --> [*]
```

### Ciclo de vida da simulação de entrevista

```mermaid
stateDiagram-v2
    [*] --> started : POST start (1 crédito ou BYOK)
    started --> started : resposta, próxima pergunta
    started --> completed : 20 respostas ou estudante encerra
    completed --> [*]
```

## 7. Decisões técnicas e trade-offs

- **Backend separado em vez de só Supabase.** O projeto tirou IA, créditos, pagamentos e e-mail do navegador e levou para uma API Hono (`docs/implementation_plan.md`). Os segredos ficam no servidor e as regras de negócio num só lugar. Trade-off: mais um serviço para hospedar; no plano free do Render ele hiberna, por isso o `apiClient` espera o `/api/health` e o `BackendWakeup` mantém a API acordada.
- **Acesso a dados híbrido.** A SPA ainda lê algumas tabelas direto pelo `supabase-js` (agências, avaliações, perfis, análises), confiando no RLS, enquanto toda mutação que mexe com créditos ou segredos passa pela API. Menos código de API e menos round trips, mas a segurança depende de RLS e checagens da API continuarem coerentes.
- **Lógica de créditos em funções SQL.** Ledger, expiração FIFO, crédito idempotente do Stripe e teto de indicações vivem em funções do Postgres chamadas com service role. Transação e idempotência saem de graça. Trade-off: é mais difícil testar e versionar do que TypeScript, e o histórico de migrations mostra várias correções nessas funções (`fix_fifo_credits_bug`, `make_add_credits_idempotent`).
- **Um SDK, vários provedores.** O Gemini é chamado pelo endpoint compatível com OpenAI, então o pacote `openai` cobre Gemini, OpenAI e Groq. O Rover tenta primeiro as chaves do usuário e depois as da plataforma, em ordem. Dá resiliência com orçamento de plano gratuito, ao custo de os modelos se comportarem um pouco diferente com o mesmo prompt e schema de ferramentas.
- **BYOK com AES-256-GCM.** As chaves dos usuários são cifradas com uma chave derivada (SHA-256) de `BYOK_ENCRYPTION_KEY`; IV e auth tag ficam salvos por chave, e as chaves decifradas nunca saem do servidor. Quem tem chave própria não consome créditos. Trade-off: o schema de env tem um padrão público de desenvolvimento e em produção só emite um aviso, então a segurança depende da configuração (item do roadmap).
- **Ferramentas do Rover como módulos simples.** Cada ferramenta exporta uma definição em JSON Schema e uma função `run*`; o `registry.ts` liga tudo num switch e num mapa de invalidação de cache. Adicionar ferramenta é simples e testável (as specs do Vitest mockam o Supabase), mas o switch cresce linearmente e os argumentos só são checados pelo JSON Schema enviado ao modelo, não por Zod.
- **Guardrails em camadas antes do LLM.** Limites por usuário no banco (registrados em `rover_abuse_logs`), detecção de prompt injection por regex, moderação da OpenAI e redação de PII. Barato e auditável, mas regex é fácil de contornar e só cobre frases conhecidas.
- **Cache de TTS por hash do conteúdo.** Perguntas iguais são sintetizadas uma vez e servidas do Storage, reduzindo custo e latência do TTS. Trade-off: o cache não tem política de expiração.
- **Rate limit em memória.** Simples e sem dependências, mas é por instância e zera ao reiniciar; atrás de load balancer depende do `x-forwarded-for`.
- **Divisão do bundle no frontend.** O `vite.config.ts` coloca jsPDF/html2canvas e suas dependências exclusivas num chunk carregado sob demanda e separa Supabase, gráficos, Framer Motion, Lucide e DnD em chunks de vendor; todas as páginas são rotas `React.lazy`.

## Documentos relacionados

- [README](../README.pt-BR.md) · [Design system](design-system.pt-BR.md) · [DESIGN.md](DESIGN.md)
- [Fluxos do Rover (HTML)](rover_flows.html) · [Diagrama de sequência BYOK (HTML)](byok_sequence_diagram.html)
- [Configuração do Stripe](STRIPE_SETUP.md) · [E-mail (Brevo)](EMAIL.md) · [Plano de refatoração](implementation_plan.md)
