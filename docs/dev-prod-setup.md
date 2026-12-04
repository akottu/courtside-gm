# Dev / Prod Environment Setup

Courtside GM uses **Vercel** for hosting and **Supabase** for database + auth.
This guide sets up separate dev and prod environments so you can test changes
without touching live user data.

## Architecture

```
main branch  ──push──▸  Vercel Production  ──▸  courtsidegm.com
                         └── prod Supabase project (live users)

dev branch   ──push──▸  Vercel Preview     ──▸  courtside-gm-game-git-dev-*.vercel.app
                         └── dev Supabase project (test data)
```

Every push to `main` deploys to production. Every push to `dev` (or any
non-main branch) deploys to a Vercel Preview URL. Each environment reads its
own Supabase credentials from Vercel's per-environment env vars.

**Region:** the production database is in Supabase's `us-west-2` (Oregon), so
the server code runs in Vercel's `pdx1` (Portland), set by `regions` in
`vercel.json`. Every API route and server-built page talks to the database
several times in a row; across the country each of those took 100-250 ms. A new
Supabase project should be in the same region (or `regions` changed to match).

## Step 1: Create a Dev Supabase Project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. Click **New Project** → name it `courtside-gm-dev`
3. Copy the **Project URL** and **anon public** key from Settings → API
4. In the dev project's SQL Editor, run every file in `db/schema/` in number order, then the seeds in `db/seed/` (see [db/DESIGN.md](../db/DESIGN.md) §2). To compare dev with prod later, run `db/tools/schema-audit.sql` on both.

## Step 2: Configure Vercel Environment Variables

In your Vercel project dashboard → **Settings → Environment Variables**:

| Variable | Production | Preview |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxx.supabase.co` (prod) | `https://yyy.supabase.co` (dev) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | prod anon key | dev anon key |
| `ANTHROPIC_API_KEY` | your API key | your API key (or omit) |

**How to set per-environment:**
1. Add the variable
2. Uncheck "Production" — set the **dev** value, check only "Preview"
3. Add the same variable again — set the **prod** value, check only "Production"

This way `main` deployments get prod Supabase and preview deployments get dev
Supabase automatically.

## Step 3: Set Up Google OAuth for Dev

The dev Supabase project needs its own Google OAuth credentials:

1. In the **dev** Supabase dashboard → Authentication → Providers → Google
2. Use the same Google Cloud OAuth client, but add the Vercel preview URL to
   the **Authorized redirect URIs** in Google Cloud Console:
   ```
   https://yyy.supabase.co/auth/v1/callback
   ```
   (where `yyy` is your dev Supabase project ref)
3. The app uses `window.location.origin` for the OAuth redirect, so it
   automatically works on any domain — no code changes needed.

## Step 4: Create the Dev Branch

```bash
git checkout -b dev
git push -u origin dev
```

Vercel will auto-deploy this as a Preview deployment. Any future push to
`dev` triggers a new preview build.

## Workflow

```
# Daily development
git checkout dev
# ... make changes ...
git add -A && git commit -m "feat: whatever"
git push                    # deploys to preview URL

# Test on the preview URL, then merge to prod
git checkout main
git merge dev
git push                    # deploys to courtsidegm.com
```

**Or** use pull requests: push to `dev`, open a PR from `dev` → `main`,
merge when ready. Vercel gives each PR its own preview URL.

## Local Development

For local dev, copy the example env file:

```bash
cp .env.local.example .env.local
```

Fill in the **dev** Supabase credentials. This keeps your local environment
isolated from prod data.

## Local Supabase for tests

Tests don't use the dev or prod projects. The API and browser-journey tests run
against a **local Supabase stack** on your own machine: real Postgres, the data
API and sign-in, built from `db/schema/` and wiped between runs. It needs:

- **Docker**: Docker Desktop or OrbStack (`brew install --cask orbstack`); one
  running engine is enough.
- **Supabase CLI**: `brew install supabase/tap/supabase`.

`supabase start` starts it (the first run downloads a few GB of images) and
prints a local URL and keys; tests use those, never the dev or prod keys.
Database-only tests use PGlite in memory and need neither tool. How tests use
each: [docs/standards/testing-standards.md](standards/testing-standards.md) §6.

## Notes

- The game works without Supabase — CPU drafts play fine with no credentials.
  Only sign-in, saved games, leaderboards and chat need Supabase.
- The dev Supabase project won't have any player data or game history. You'll
  need to play some games to populate it.
- Both environments share the same `players.json` and game logic — only the
  database and auth are separated.
