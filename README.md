# Prodizzy

Prodizzy is a private founder inbox that collects public inbound, ranks it against current company priorities, and prepares editable reply drafts.

## Quickstart

```sh
npm ci
npx vercel link --yes --project prodizzy-app
npx vercel env pull .env.local --environment=development --yes
npm run dev
```

## What you'll see

Open http://localhost:3000 for the Prodizzy landing page. Sign in at http://localhost:3000/login to reach the founder review desk, where submissions are ranked and displayed with notes, history, AI status, and reply drafts.

## Requirements

- Node.js 24
- npm
- Access to the `prodizzy-app` Vercel project
- Supabase CLI for database migrations
- Docker only when running the full Supabase stack locally
- `AI_API_KEY` is optional; deterministic scoring and template drafts work without it

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Vercel says the project cannot be found | Run `npx vercel login`, then repeat the link and environment pull commands. |
| Login or submissions report missing configuration | Confirm `.env.local` contains the Supabase URL, publishable key, server key, and rate-limit salt. |
| Database types do not match a migration | Run `supabase link --project-ref roccgpvgwvouyqqithpb`, `supabase db push`, then `supabase gen types typescript --linked > src/lib/supabase/database.types.ts`. |

## Project structure

- `src/app/` contains Next.js pages, protected APIs, auth callbacks, legal pages, and the founder dashboard.
- `src/lib/` contains Supabase clients, validation, scoring, AI enrichment, drafts, and safe logging.
- `supabase/migrations/` is the ordered source of truth for the production database.
- `scripts/` contains score backfill, enrichment worker, and end-to-end smoke commands.
- `tests/` contains deterministic unit and contract tests.
- `.github/workflows/ci.yml` runs typecheck, lint, tests, and the production build.
- `TITAN-PRODIZZY-MVP.txt` records the local Agent Titan plan, progress, QA results, and shipping state.
