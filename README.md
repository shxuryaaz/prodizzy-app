# Prodizzy

Prodizzy is a private founder inbox. People reach you through one public link, every request is scored against the priorities you set, and the queue shows the reasons behind the order.

## Quickstart

```sh
npm ci
npx vercel link --yes --project prodizzy-app
npx vercel env pull .env.local --environment=development --yes
npm run dev
```

## What you'll see

Open http://localhost:3000. The landing page opens on one example request with its score broken into two groups: FIT, worth 69 points, is whether the request matches a priority you switched on, and CONTEXT, worth 31, is how much the sender explained themselves.

Sign in at http://localhost:3000/login to reach the review desk. Each row in the queue carries its own score bar, so two requests that both rank highly still look different. Open a row for the full breakdown, the reasons, notes, history, and an editable reply draft. Approving a draft never sends it.

## Requirements

- Node.js 24
- npm
- Access to the `prodizzy-app` Vercel project
- Supabase CLI for database migrations
- Docker only when running the full Supabase stack locally
- `AI_API_KEY` is optional. Scoring and template drafts work without it

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Vercel says the project cannot be found | Run `npx vercel login`, then repeat the link and environment pull commands. |
| Login or submissions report missing configuration | Confirm `.env.local` contains the Supabase URL, publishable key, server key, and rate-limit salt. |
| Queue rows show `--` instead of a score | Those submissions predate the scoring rubric. Run `npm run scores:backfill`. |
| Database types do not match a migration | Run `supabase link --project-ref roccgpvgwvouyqqithpb`, `supabase db push`, then `supabase gen types typescript --linked > src/lib/supabase/database.types.ts`. |

## Project structure

- `src/app/page.tsx` is the landing page. It is a normal prerendered page, not an exported design file.
- `src/app/` also holds the review desk, protected APIs, auth callbacks, and legal pages.
- `src/components/score-bar.tsx` draws the four rubric parts. Both the landing page and the desk use it.
- `src/lib/scoring.ts` is the rubric itself: 45 for priority, 24 for signals, 15 for profile, 16 for detail.
- `src/lib/` also holds Supabase clients, validation, AI enrichment, drafts, and safe logging.
- `supabase/migrations/` is the ordered source of truth for the production database.
- `scripts/` contains score backfill, the enrichment worker, and the end-to-end smoke command.
- `tests/` contains unit and contract tests. `score-bar.test.ts` fails if the bar and the rubric drift apart.
- `.github/workflows/ci.yml` runs typecheck, lint, tests, and the production build.
- `TITAN-PRODIZZY-MVP.txt` and `TITAN-PRODIZZY-UI.txt` record the two Agent Titan runs.
