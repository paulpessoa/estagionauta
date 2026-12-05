# Estagionauta

[Versão em português](README.pt-BR.md)

Web app for Brazilian students looking for an internship. It gathers resume analysis, interview practice with AI, a directory of internship agencies, an application board and a calculator for the paid recess defined by the Brazilian internship law (Lei 11.788/2008). The interface is in Portuguese.

Live at [estagionauta.com.br](https://estagionauta.com.br).

## Screenshots

| Desktop | Mobile |
|---|---|
| ![Home page, desktop](docs/screenshots/home-desktop.png) | <img src="docs/screenshots/home-mobile.png" alt="Home page, mobile" width="260"> |
| ![Agency directory, desktop](docs/screenshots/agencies-desktop.png) | <img src="docs/screenshots/agencies-mobile.png" alt="Agency directory, mobile" width="260"> |
| ![Recess calculator, desktop](docs/screenshots/recess-calculator-desktop.png) | <img src="docs/screenshots/recess-calculator-mobile.png" alt="Recess calculator, mobile" width="260"> |
| ![Pricing, desktop](docs/screenshots/pricing-desktop.png) | <img src="docs/screenshots/pricing-mobile.png" alt="Pricing, mobile" width="260"> |

## What it does

- **Resume analysis**: PDF upload, optional target job, structured AI feedback.
- **Resume generator**: builds a resume from profile data.
- **Interview simulator**: text and voice, with a final report.
- **Rover**: an assistant with server-side tool calling (profile, credits, applications, reminders, agencies, coupons).
- **Agency directory**: search by state, city and type, with moderated reviews.
- **Application board**: Kanban with reminders.
- **Recess calculator**.
- **Credits**: paid through Stripe Checkout, plus coupons and referrals. Users may also register their own Gemini or OpenAI key.
- **Admin area**: moderation and operations.

The same API is exposed to AI assistants through [estagionauta-mcp](https://github.com/paulpessoa/estagionauta-mcp).

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, React Router |
| API | Hono on Node, TypeScript, Zod |
| Data and auth | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| AI | Gemini through the OpenAI-compatible endpoint, with OpenAI and Groq as fallbacks |
| Payments and e-mail | Stripe, Brevo |
| Hosting | Vercel (frontend), Render (API, see `render.yaml`) |
| Tests and CI | Vitest (API), Playwright (end to end), GitHub Actions |

Architecture, decisions and known limits: [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md).

## Running locally

Requirements: Node 22, a Supabase project, a Gemini API key and Stripe test keys.

```bash
git clone https://github.com/paulpessoa/estagionauta.git
cd estagionauta
npm install
npm --prefix api install

cp .env.example .env
cp api/.env.example api/.env
```

Fill in both files. In `api/.env`, set `CLIENT_URL=http://localhost:8080` (the Vite dev server port). Apply the migrations in `supabase/migrations/` to your project with the Supabase CLI (`supabase link`, then `supabase db push`).

```bash
npm run dev            # frontend, http://localhost:8080
npm --prefix api run dev   # API, http://localhost:3001
```

Checks:

```bash
npm run lint && npm run typecheck && npm run build
npm --prefix api run build && npm --prefix api test
npm run test:e2e       # needs a real test user, configured in .env.test
```

The API tests use mocks but still require the environment variables to be present; `.github/workflows/ci.yml` lists dummy values that work.

## Layout

```
src/        frontend
api/        Hono API (routes, services, Rover tools, tests)
shared/     TypeScript types used by both sides
supabase/   migrations
docs/       system design, design system, e-mail and Stripe notes
```

## Status

The product is online. The API runs on Render's free plan, so the first request after a period of inactivity can take tens of seconds; the frontend waits for it.

Next steps:

1. Extract text from the uploaded PDF before sending it to the model.
2. Make coupon redemption atomic in the database.
3. Resolve the remaining `react-hooks/exhaustive-deps` warnings.
4. Plan the major upgrades (Vite, React, React Router, Zod, Vitest).
