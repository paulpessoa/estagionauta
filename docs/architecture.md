**English** | [Português](architecture.pt-BR.md)

# Architecture

This document describes how Estagionauta is built, based on the code in this repository. For setup instructions see the [README](../README.md); for visual guidelines see the [design system](design-system.md).

## 1. System context

Estagionauta is a monorepo with three deployable parts:

- **`src/`** — React 18 + Vite SPA, deployed on Vercel (`vercel.json` rewrites every path to the SPA).
- **`api/`** — Hono 4 HTTP API on Node, deployable with the Render blueprint (`render.yaml`, free plan, health check `/api/health`) or the multi-stage `Dockerfile` (Cloud Run is referenced in `docs/implementation_plan.md`).
- **`supabase/`** — SQL migrations: tables, RLS policies, triggers and credit functions.

`shared/types/` holds TypeScript types imported by both sides.

```mermaid
flowchart TD
    subgraph Client["Browser"]
        SPA["React SPA (Vite)"]
        Rover["Rover drawer"]
        Speech["Web Speech API (voice input)"]
    end

    subgraph Backend["Hono API (Node)"]
        MW["Middlewares: logger, rate limit, CORS, auth JWT, admin"]
        Routes["Routes: analysis, simulator, rover, kanban, credits, stripe, referral, rewards, user, admin, email, agencies"]
        Tools["Rover tool registry (34 tools)"]
        AISvc["AI service with provider fallback"]
        Crypto["BYOK crypto (AES-256-GCM)"]
        Abuse["Abuse service (Rover rate limits)"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth (password, magic link, Google, LinkedIn)"]
        DB[("Postgres + RLS + SQL functions")]
        Storage[("Storage: avatars, agency logos, TTS cache")]
    end

    subgraph External["External services"]
        Gemini["Gemini (OpenAI-compatible endpoint)"]
        OpenAI["OpenAI: gpt-4o-mini, tts-1, moderation"]
        Groq["Groq"]
        Stripe["Stripe Checkout"]
        Brevo["Brevo e-mail API"]
        Maps["Google Maps JS API"]
    end

    MCP["estagionauta-mcp (separate repo)"]

    SPA --> Auth
    SPA -->|"RLS-protected reads"| DB
    SPA -->|"uploads"| Storage
    SPA -->|"REST + Bearer JWT"| MW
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

### Request path

1. `src/lib/apiClient.ts` attaches the Supabase access token as `Authorization: Bearer <jwt>`. Before the first call it waits for `/api/health` (up to 90 s) because the Render free tier sleeps; `BackendWakeup` also pings every 10 minutes while the tab is open.
2. `api/src/app.ts` applies the structured logger, an in-memory per-IP rate limiter (5 req / 10 min on `/api/email/send`, `/api/analysis/analyze` and `/api/simulator/start`, 100 req/min by default; disabled in development and test) and an allow-list CORS policy.
3. `authMiddleware` validates the token with `supabaseAdmin.auth.getUser(token)` and stores the user in the Hono context. `adminMiddleware` additionally checks `user_profiles.role` for `admin` or `moderator`.
4. Routes validate bodies with `@hono/zod-validator` and use the service-role Supabase client.

## 2. Main user flows

### 2.1 Resume analysis

```mermaid
flowchart TD
    A["Student opens /analises/new"] --> B["Fills questionnaire and drops a PDF (max 5 MB)"]
    B --> C{"Required fields filled?"}
    C -->|"no"| B
    C -->|"yes"| D{"At least 3 credits? (client check)"}
    D -->|"no"| P["Prompt to buy credits at /precos"]
    D -->|"yes"| E["Browser reads the PDF as base64"]
    E --> F["POST /api/analysis/analyze"]
    F --> G{"User has a BYOK Gemini key?"}
    G -->|"yes"| I["Call Gemini with the user key, 0 credits"]
    G -->|"no"| H["RPC consume_credits (3 credits)"]
    H -->|"insufficient"| X["402 Payment Required"]
    H -->|"ok"| J["Call AI with provider fallback"]
    I --> K{"AI call succeeded?"}
    J --> K
    K -->|"no"| L["Heuristic fallback analysis (used_fallback = true)"]
    K -->|"yes"| M["Structured JSON: strengths, improvements, recommendations, scores"]
    L --> N["Insert into curriculum_analysis"]
    M --> N
    N --> O["Redirect to /analise/:id, optional PDF export"]
```

### 2.2 Interview simulator

```mermaid
flowchart TD
    A["Student opens /simulador-entrevistas"] --> B["Chooses role, company or agency, interviewer type"]
    B --> C["POST /api/simulator/start"]
    C --> D{"BYOK key?"}
    D -->|"no"| E["consume_credits (1 credit)"]
    D -->|"yes"| F["Skip credits"]
    E --> G["AI generates first question, row in interview_simulations"]
    F --> G
    G --> H["Question is spoken via POST /api/simulator/tts"]
    H --> I["Student answers by text or voice (Web Speech API)"]
    I --> J["POST /api/simulator/:id/answer"]
    J --> K{"20 answers reached?"}
    K -->|"no"| L["AI generates next question"]
    L --> H
    K -->|"yes"| M["AI generates feedback, status completed"]
    I -->|"after 5 answers, student may end"| N["POST /api/simulator/:id/end"]
    N --> M
```

### 2.3 Buying credits

```mermaid
flowchart TD
    A["Student opens /precos or asks Rover to buy credits"] --> B["POST /api/stripe/checkout with planId"]
    B --> C["Server maps planId to price ID and credits (cosmonauta 30, astronauta 90)"]
    C --> D["Stripe Checkout session with userId and credits in metadata"]
    D --> E["Student pays on Stripe"]
    E --> F["Stripe calls POST /api/stripe/webhook"]
    F --> G{"Signature valid?"}
    G -->|"no"| H["400"]
    G -->|"yes"| I["RPC add_credits (idempotent on payment intent)"]
    I --> J["Purchase row with 2-month expiry, referral bonus on first purchase"]
    E --> K["Redirect to /sucesso?session_id=..."]
    K --> L["POST /api/stripe/verify-session shows the summary"]
```

### 2.4 Talking to Rover

```mermaid
flowchart LR
    A["Student types or speaks in the Rover drawer"] --> B["POST /api/rover/message"]
    B --> C["Guardrails: abuse limits, prompt-injection regex, moderation, PII redaction"]
    C --> D["Tool-calling loop (max 5 rounds)"]
    D --> E["Reply text with optional rover-card blocks"]
    E --> F["Drawer renders cards and invalidates React Query domains"]
```

## 3. Sequence: Rover tool-calling loop

The most involved flow in the codebase (`api/src/routes/rover.routes.ts`, `api/src/tools/registry.ts`, `src/components/rover/RoverDrawer.tsx`).

```mermaid
sequenceDiagram
    autonumber
    participant U as Student
    participant FE as Rover drawer
    participant API as Hono API
    participant DB as Supabase Postgres
    participant LLM as LLM providers
    participant T as Tool registry

    U->>FE: Message (text or speech-to-text)
    FE->>API: POST /api/rover/message with Bearer JWT
    API->>DB: Load and decrypt BYOK keys
    alt No personal key
        API->>DB: checkAbuse (cooldown, 15 per 5 min, 30 per hour, 100 per day)
    end
    API->>API: Prompt-injection regex check
    opt OPENAI_API_KEY configured
        API->>LLM: Moderation check
    end
    API->>API: Redact CPF and card numbers
    API->>DB: Save user message, load last 20 messages
    loop Up to 5 rounds
        API->>LLM: Chat completion with tools (user Gemini, user OpenAI, system Gemini, system OpenAI, Groq in order)
        alt Model requests tool calls
            API->>DB: Save assistant tool_calls
            API->>T: executeRoverTool(name, args, userId)
            T->>DB: Read or write user data
            T-->>API: JSON result
            API->>DB: Save tool message
            API->>API: Collect invalidated domains
        else Final answer
            API->>DB: Save assistant message
        end
    end
    API-->>FE: response text and invalidates list
    FE->>FE: Render text and rover-card blocks
    FE->>FE: queryClient.invalidateQueries per domain
```

Notes:
- Every message (user, assistant tool call, tool result, final answer) is persisted in `rover_messages`, so history survives reloads and can be replayed to the model with correct `tool_call_id` pairing. When the 20-message window cuts through a tool exchange, the history is trimmed to start at the first user message.
- If the model returns an empty answer, a second tool-less completion is requested; if the loop hits 5 rounds, a fixed message is returned.
- `toolInvalidations` maps tools to React Query domains (`profile`, `credits`, `candidatures`, `referrals`, `agencies`), so the UI refreshes only what the agent changed.

## 4. Sequence: Stripe purchase

```mermaid
sequenceDiagram
    autonumber
    participant U as Student
    participant FE as SPA
    participant API as Hono API
    participant S as Stripe
    participant DB as Supabase Postgres

    U->>FE: Choose a credit pack
    FE->>API: POST /api/stripe/checkout planId
    API->>S: Create Checkout session with metadata userId, planId, credits
    S-->>API: Session URL
    API-->>FE: url
    FE->>S: Redirect to hosted checkout
    U->>S: Pay
    S->>API: POST /api/stripe/webhook with stripe-signature
    API->>API: constructEvent verifies the raw body
    API->>DB: rpc add_credits(user, credits, payment_intent)
    DB->>DB: Return early if payment_intent already exists
    DB->>DB: Insert purchase with 2-month expiry, recompute balance, referral bonus
    API-->>S: 200 received
    S-->>FE: Redirect to /sucesso?session_id
    FE->>API: POST /api/stripe/verify-session
    API->>S: Retrieve session
    API-->>FE: Plan name, credits, amount
```

## 5. Sequence: interviewer voice with cache

```mermaid
sequenceDiagram
    participant FE as Simulator page
    participant API as Hono API
    participant ST as Supabase Storage
    participant OAI as OpenAI TTS

    FE->>API: POST /api/simulator/tts text and voice
    API->>API: key = sha256 of voice and text
    API->>ST: Download simulator-audio/tts-cache/key.mp3
    alt Cache hit
        ST-->>API: mp3
        API-->>FE: audio/mpeg with X-Cache HIT
    else Cache miss
        API->>OAI: audio.speech.create tts-1 (user OpenAI key first, else platform key)
        OAI-->>API: mp3
        API-)ST: Upload mp3 (fire and forget)
        API-->>FE: audio/mpeg
    end
```

## 6. Data model

Simplified from `supabase/migrations/` (main tables only; several tables reference `auth.users(id)`, which is the same UUID as `user_profiles.id`).

```mermaid
erDiagram
    USER_PROFILES {
        uuid id PK
        text email
        user_role role "student, agency, admin, moderator"
        int credits "cached active balance"
        text referral_code
        uuid referred_by FK
        text encrypted_gemini_key "plus iv and tag"
        text encrypted_openai_key "plus iv and tag"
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

    USER_PROFILES ||--o{ CREDIT_TRANSACTIONS : "owns"
    USER_PROFILES ||--o{ CURRICULUM_ANALYSIS : "requests"
    USER_PROFILES ||--o{ INTERVIEW_SIMULATIONS : "runs"
    USER_PROFILES ||--o{ KANBAN_APPLICATIONS : "tracks"
    KANBAN_APPLICATIONS ||--o{ KANBAN_REMINDERS : "has"
    USER_PROFILES ||--o{ USER_REMINDERS : "sets"
    KANBAN_APPLICATIONS |o--o{ USER_REMINDERS : "linked to"
    USER_PROFILES ||--o{ AGENCY_REVIEWS : "writes"
    AGENCIES ||--o{ AGENCY_REVIEWS : "receives"
    AGENCIES |o--o{ INTERVIEW_SIMULATIONS : "context for"
    COUPONS ||--o{ COUPON_REDEMPTIONS : "redeemed as"
    USER_PROFILES ||--o{ COUPON_REDEMPTIONS : "redeems"
    USER_PROFILES ||--o{ REFERRAL_INVITES : "sends"
    USER_PROFILES |o--o{ USER_PROFILES : "referred by"
    USER_PROFILES ||--o{ ROVER_MESSAGES : "chats"
    USER_PROFILES ||--o{ ROVER_ABUSE_LOGS : "flagged in"
    USER_PROFILES ||--o{ GENERATED_RESUMES : "generates"
    USER_PROFILES ||--o{ USER_TASKS : "completes"
```

Other tables: `agency_comments`, `agency_reports`, `comment_reactions`, `comment_reports`, `feedbacks`, `email_logs`, `admin_audit_logs`, `role_permissions`, `user_roles`, `analysis_screenshots`.

### Credit ledger

Credits are an append-only ledger in `credit_transactions`; `user_profiles.credits` is only a cache.

- `get_active_credits(user)` walks deposits in chronological order, subtracts total usage FIFO and sums what is left of deposits that have not expired (bonuses have no expiry). It then updates the cache.
- `consume_credits(user, amount, description)` checks the active balance, inserts a `usage` row and triggers the referral sign-up bonus check on first activity.
- `add_credits(...)` returns early if the Stripe payment intent was already processed, inserts a `purchase` row expiring in 2 months and rewards the referrer on the invitee's first purchase.
- `reward_referrer_bonus` caps referral bonuses at 15 credits per referrer.
- New users get 5 welcome credits from the `handle_new_user` trigger.
- A `BEFORE UPDATE` trigger on `user_profiles` (`check_user_profile_update`) blocks non-admin authenticated users from changing `role` or any credit column.

### Referral invite lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending : invite sent by e-mail or link
    pending --> registered : friend signs up with referral code
    registered --> active : friend makes first purchase
    active --> [*]
```

### Interview simulation lifecycle

```mermaid
stateDiagram-v2
    [*] --> started : POST start (1 credit or BYOK)
    started --> started : answer, next question
    started --> completed : 20 answers or student ends
    completed --> [*]
```

## 7. Key technical decisions and trade-offs

- **Split backend instead of Supabase-only.** The project moved AI, credits, payments and e-mail out of the browser into a Hono API (`docs/implementation_plan.md`). Secrets stay server-side and business rules are enforced in one place. Trade-off: one more service to host; on the Render free tier it sleeps, which is why `apiClient` waits for `/api/health` and `BackendWakeup` keeps it warm.
- **Hybrid data access.** The SPA still reads some tables directly through `supabase-js` (agencies, reviews, profiles, analyses), relying on RLS, while every mutation that touches credits or secrets goes through the API. Less API code and fewer round trips, but security depends on both RLS policies and API checks staying consistent.
- **Credit logic in SQL functions.** Ledger, FIFO expiry, idempotent Stripe crediting and referral caps live in Postgres functions called with the service role. Transactions and idempotency come for free. Trade-off: logic is harder to unit test and to version than TypeScript, and the migration history shows several fixes to these functions (`fix_fifo_credits_bug`, `make_add_credits_idempotent`).
- **One SDK, many providers.** Gemini is called through its OpenAI-compatible endpoint, so the `openai` package covers Gemini, OpenAI and Groq. Rover tries user keys first, then platform keys, in order. This gives resilience on a free-tier budget, at the cost of models behaving slightly differently with the same prompt and tool schema.
- **BYOK with AES-256-GCM.** User keys are encrypted with a key derived (SHA-256) from `BYOK_ENCRYPTION_KEY`; IV and auth tag are stored per key, and decrypted keys never leave the server. Users with a key skip credit consumption. Trade-off: the env schema has a public development default and only logs a warning in production, so production safety depends on configuration (tracked in the roadmap).
- **Rover tools as plain modules.** Each tool exports a JSON-schema definition and a `run*` function; `registry.ts` wires them into a switch and a cache-invalidation map. Adding a tool is simple and testable (Vitest specs mock Supabase), but the switch grows linearly and tool arguments are only checked by the JSON schema given to the model, not by Zod.
- **Layered guardrails before the LLM.** Per-user DB-based limits (persisted in `rover_abuse_logs`), regex prompt-injection detection, OpenAI moderation and PII redaction. Cheap and auditable, but regex detection is easy to bypass and only covers known phrasings.
- **TTS cache keyed by content hash.** Identical interviewer questions are synthesized once and served from Storage, which cuts OpenAI TTS cost and latency. Trade-off: the cache has no eviction policy.
- **In-memory rate limiting.** Simple and dependency-free, but per-instance and reset on restart; behind a load balancer it relies on `x-forwarded-for`.
- **Frontend bundle splitting.** `vite.config.ts` puts jsPDF/html2canvas and their exclusive dependencies in a lazily loaded chunk and splits Supabase, charts, Framer Motion, Lucide and DnD into vendor chunks; all pages are `React.lazy` routes.

## Related documents

- [README](../README.md) · [Design system](design-system.md) · [DESIGN.md](DESIGN.md)
- [Rover flows (HTML)](rover_flows.html) · [BYOK sequence diagram (HTML)](byok_sequence_diagram.html)
- [Stripe setup](STRIPE_SETUP.md) · [E-mail (Brevo)](EMAIL.md) · [Refactoring plan](implementation_plan.md)
