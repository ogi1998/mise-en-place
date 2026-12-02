# Mise en Place

Restaurant booking and management app, built for Slovenian restaurants. Staff use the manager panel; guests book through public pages (`/widget/[slug]`, `/vouchers/[slug]`).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, RLS) · Resend (email) · Vercel

## Setup

Requires Node 22+ and the [Supabase CLI](https://supabase.com/docs/guides/cli) (installed as a dev dependency).

```bash
npm install
cp .env.example .env.local   # fill in Supabase and Resend keys
npm run dev
```

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server Supabase clients |
| `SUPABASE_SECRET_KEY` | Server-only client for guest-facing API routes (bypasses RLS) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Booking and voucher emails |

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:new <name>` | Create a new migration file in `supabase/migrations/` |
| `npm run db:push -- --remote` | Apply unapplied migrations to the cloud project |
| `npm run db:types` | Regenerate `src/types/supabase.ts` from the cloud schema |
| `npm run db:status` | List local vs applied migrations |
| `npm run db:diff` | Show drift between migrations and the cloud (needs Docker) |

CI (`.github/workflows/ci.yml`) runs typecheck, lint and build on every pull request and push to `master`.

## Database

Development runs against the cloud Supabase project; there is no local Supabase stack. `supabase/migrations/` is the source of truth for the schema. Every schema change is a migration file committed with the PR that needs it, never an edit in the dashboard SQL editor.

`db/` and `docker-compose.yml` are a frozen plain-Postgres snapshot kept for a possible future move off Supabase. Don't edit them.
