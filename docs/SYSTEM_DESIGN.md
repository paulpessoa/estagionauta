# System design: Estagionauta

This document describes what the code in this repository does.

## Problem and user

The user is a student in Brazil looking for, or doing, an internship. The app puts in one place: resume feedback and generation, interview practice, a directory of internship agencies with reviews, tracking of applications and reminders, and the calculation of paid recess under Lei 11.788/2008.

## End-to-end flow

```mermaid
flowchart LR
    U[Student] --> W[React SPA on Vercel]
    W -->|sign in| A[Supabase Auth]
    W -->|REST with JWT| API[Hono API on Render]
    M[estagionauta-mcp] -->|REST with JWT| API
    API -->|validate token| A
    API -->|service role| DB[(PostgreSQL)]
    API --> S[Supabase Storage]
    API --> LLM[Gemini, OpenAI, Groq]
    API --> ST[Stripe]
    ST -->|signed webhook| API
    API --> B[Brevo]
    W -->|some reads and uploads, under RLS| DB
```

### One important action: a Rover message

1. The drawer (`src/components/rover/RoverDrawer.tsx`) calls `POST /api/rover/message` with the Supabase access token.
2. `authMiddleware` validates the token with Supabase.
3. If the user has no key of their own, `checkAbuse` applies per-user limits (cooldown, 30 per hour, 100 per day) counted in the database.
4. The message passes a pattern filter against prompt injection, OpenAI moderation when a key is configured, and redaction of CPF and card numbers. The redacted text is what gets stored.
5. The last 20 messages are loaded and sent with the tool definitions from `api/src/tools/registry.ts`. Providers are tried in order until one answers.
6. Requested tools run on the server with the authenticated user id, for at most 5 rounds. Calls and results are stored.
7. The response lists which data domains changed, so the frontend can invalidate the matching TanStack Query keys (`src/lib/queryKeys.ts`).

## Data

Schema lives in `supabase/migrations/`.

| Area | Main tables |
|---|---|
| Users and roles | `user_profiles`, `user_roles`, `role_permissions` |
| Credits | `credit_transactions`, `coupons`, `coupon_redemptions`, `referral_invites`, `user_tasks` |
| Resumes and interviews | `curriculum_analysis`, `generated_resumes`, `interview_simulations` |
| Applications | `kanban_applications`, `kanban_reminders`, `user_reminders` |
| Agencies | `agencies`, `agency_reviews`, `agency_comments`, `agency_reports`, `comment_reactions`, `comment_reports` |
| Assistant | Rover message and abuse log tables (created as `copilot_*`, later renamed) |
| Operations | `email_logs`, `admin_audit_logs`, `feedbacks` |

Access: the API uses the service role and filters by the authenticated user in code. Direct access from the browser is subject to Row Level Security. `add_credits` has execution revoked from `anon` and `authenticated` and is granted to `service_role`.

The credit balance is derived from the transaction ledger: the SQL function `get_active_credits` consumes deposits in chronological order, ignores expired ones and caches the result in `user_profiles.credits`.

## Decisions

| Decision | Discarded alternative | Why | Cost accepted |
|---|---|---|---|
| Separate Hono API in `api/`, same repository | Business logic in the browser or in Edge Functions | Secrets, credits, payments and AI calls stay on the server; types are shared through `shared/` | Two builds, two lockfiles and two hosts |
| Supabase for database, auth and storage | Self-managed PostgreSQL and own auth | Little infrastructure to operate | API code with the service role must check ownership itself |
| Credit ledger with FIFO expiry computed in SQL | A single mutable balance column | History and expiry per deposit | The balance function walks the user's deposits on each call |
| Gemini through the OpenAI SDK, with fallbacks | One provider and its own SDK | One client shape for three providers and for user-provided keys | Behaviour differs between providers and has to be tolerated |
| Bring your own key, encrypted with AES-256-GCM | Only platform keys | Users can use the AI features without credits | Key management and rotation (`api/scripts/rotate_byok_key.cjs`) |
| API on Render free plan | Paid always-on instance | No hosting cost | Cold start; the frontend polls `/api/health` before calling (`src/lib/apiClient.ts`) |

## Paradigms and patterns

- Declarative: React components and the route table (`src/route.ts`), Zod schemas on API input (`api/src/routes/`), RLS policies in SQL (`supabase/migrations/`).
- Functional: Rover tools are a definition object plus an async function (`api/src/tools/`), collected in a registry (`api/src/tools/registry.ts`).
- Event driven: Stripe webhook (`api/src/routes/stripe.routes.ts`), database triggers in the migrations, query invalidation after tool calls.
- Layered middleware: authentication, administration role, rate limit and structured logs (`api/src/middleware/`).
- Server state in TanStack Query with central keys (`src/lib/queryKeys.ts`).

## Security

- **Authentication**: Supabase Auth in the browser (password, one-time link and social providers). The API validates the bearer token on protected routes.
- **Authorization**: admin routes read the role from `user_profiles` (`api/src/middleware/admin.middleware.ts`); protected pages are also guarded in the client (`src/components/ProtectedRoute.tsx`).
- **Payments**: prices come from server-side environment variables, the webhook signature is verified, and `add_credits` skips a payment intent that was already recorded.
- **Secrets**: server keys exist only in the API environment. The Supabase anon key is public by design.
- **Personal data**: resumes and profiles are personal data. CPF and card numbers are redacted from assistant messages. Analytics (Microsoft Clarity) loads after cookie consent.
- **Weak points**: the rate limit is per process memory and trusts `X-Forwarded-For`; the prompt injection filter is a list of patterns and is not a strong barrier; the assistant can write user data through tools without a confirmation step; `BYOK_ENCRYPTION_KEY` has a development default and production only warns when it is used.

## Operation and cost

- Frontend on Vercel; API on Render, described in `render.yaml`, with `/api/health` as health check. A `Dockerfile` for the API is also present.
- CI (`.github/workflows/ci.yml`): lint, type check and build for the frontend; build and Vitest for the API.
- Failures are visible through JSON request logs (`structuredLogger.middleware.ts`) and the `email_logs` table. There is no error tracker or alerting configured in the code.
- Variable cost comes from the AI providers; free tiers apply to hosting and e-mail according to the configuration files and notes.

## Limits and scale

What breaks first with ten times the traffic:

1. A single small API instance with cold starts, and a rate limit that is not shared between instances.
2. AI provider quotas; LLM calls are synchronous inside the request.
3. Brevo's daily sending limit on the free plan.
4. `get_active_credits` grows with the length of each user's ledger.

Known functional limits:

- The resume PDF is sent to the API as base64 and placed in the prompt as is; there is no text extraction step.
- When the AI call for resume analysis fails, a generic fallback result is returned and flagged with `used_fallback`; credits are consumed before the call.
- Coupon redemption increments `used_count` outside a transaction (`api/src/tools/redeem_coupon.ts`).
- The recess calculation approximates a month as 30 days.
- Playwright tests need a real user and are not part of CI.

## Next milestones

| Milestone | Value for the user | Done when |
|---|---|---|
| PDF text extraction | Analysis based on the actual resume content | A test with a sample PDF shows its text in the prompt |
| Charge only for successful analysis | No credits spent on a generic result | A failed AI call leaves the balance unchanged |
| Atomic coupon redemption | Usage limits respected under concurrency | A database function enforces `max_uses` |
| OAuth for the MCP server | Connect an assistant without copying a token | See `docs/OAUTH_PLAN.md` in estagionauta-mcp |
| Error tracking | Failures noticed before users report them | An alert fires on server errors |
