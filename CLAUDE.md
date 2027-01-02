# Courtside GM

A browser game for NBA fans. You're a GM with a budget: bid on all-time players from a themed pool against a CPU or other people, fill a 5-man roster, and a simulated best-of-7 series decides the winner. Around that: alternative modes (Blacktop, Full GM, Deficit, Mystery, Nomination, Sunk Cost, X-Factor, Downhill, Falling Price, Package Deal, Sealed List, Second Price, Gauntlet, Playoff Run, The Cut), a Franchise game, ratings against CPU levels (Rookie to Legend), online PvP and group drafts, daily themes, a daily poll and weekly challenges, coins, achievements, cosmetics, friends, chat and email.

## Stack

- Next.js 14 (App Router) + React 18 + TypeScript (strict) + Tailwind CSS
- Supabase: Postgres, auth (Google), Realtime, row-level security
- Vercel: hosting, cron jobs (`vercel.json`)
- Resend (email), Anthropic SDK (AI recaps and GM titles)
- Tests: `node:test` via `tsx`; PGlite for database tests; the local Supabase stack (Docker + Supabase CLI) for API and browser-journey tests; Playwright for browser tests

## Commands

```bash
npm run dev           # local dev server
npm run check         # lint + typecheck + inventory + tests with coverage + measures: run before every commit
npm run format        # Prettier (CI fails on unformatted code)
npm run build         # production build: run before a PR
npm run test:changed  # only the tests that reach what changed since main (quick loop)
npm run test:timing   # tests with per-file and per-test times, slow ones flagged
npm run test:isolated # the same tests, one process per file
npm run test:inventory # tests/INVENTORY.md lists every action and how it's tested (--write to update)
npm run test:coverage # tests with V8 coverage, each layer checked against its floor in measures.json
npm run measures      # every measure against its limit (-- --write locks in what improved; -- --files lists the files)
npm run mutation      # mutation testing for src/domain, by hand (~1 h; -- --write records tests/MUTATION.md)
npm run test:api      # API tests against the local Supabase stack (supabase start first)
npm run test:e2e      # browser smoke test against a running app (BASE_URL, default :3000)
npm run test:journeys # browser journeys: starts the app on the local Supabase stack (supabase start first)
```

CI runs on pull requests only (not again on the merge to main), kept short because a private repo gets about 2,000 Actions minutes a month: `.github/workflows/ci.yml` is the quick check on every push (lint, format check, typecheck, inventory, unit/config/database/UI tests, the measures read from the code; coverage floors are `npm run check`'s; Vercel builds every PR itself). `.github/workflows/ci-full.yml` runs the API tests and the browser journeys only on PRs labelled `full-ci`: add the label (`gh api repos/akottu/courtside-gm/issues/<N>/labels -f "labels[]=full-ci"`) to any PR that touches `src/server/`, `src/app/api/`, `src/data/`, `db/` or a player's flow through the site. A PR merges when `check`, `Vercel Preview Comments` and, with the label, `api` and `journeys` have passed.

## What to run before pushing

- **Always:** `npm run check`. Also `npm run build` when pages or routes changed: CI doesn't build (Vercel does, after the push, so a broken build is found late).
- **Measures only get better** (`measures.json`, architecture-standards §10): coverage per layer, duplication, oversized files, mode branches, lint exceptions, open violations, inventory gaps, folder docs. `npm run check` fails when one slips (add the tests, split the file, remove the branch) or when one improved without its limit moving (`npm run measures -- --write`, then commit `measures.json`). New code in a layer needs tests or that layer's coverage drops.
- **Journeys:** only the files for the flows you changed (`npm run test:journeys -- --dev <file>`), never the full suite: CI runs every journey on `full-ci` PRs. Run one locally with `HEADED=1` to debug a journey that failed in CI. (The API tests and journeys need Docker: the owner's Mac has it; the Claude sessions don't, so they label the PR instead.)
- **Mutation-check a journey** only when you've just written a new one.

After changing any `src/content/pools/*.json`, run `npx tsx scripts/data/build-pool-data.ts` to regenerate the pool data: `src/domain/players/poolData.generated.ts` (server), `public/data/pools-<hash>.json` (browsers) and `poolIndex.generated.ts` (ids and sizes). Never edit them by hand; a test fails if they're stale. The pool data isn't in pages' JavaScript: a page that uses players waits for it in `<PoolDataGate>` (its layout); counting or listing pools uses the index and needs no data.

## Layers

Read [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md) before adding a file.

Each folder has its own CLAUDE.md with its rules. ESLint (`.eslintrc.json`) fails the build on an import that crosses layers the wrong way.

| Layer | Folder | May import |
|---|---|---|
| Pages | `src/app/` | components, hooks, domain, content (server-rendered files: also server) |
| API routes | `src/app/api/` | server, domain, data queries that take a client |
| UI | `src/components/` | hooks, domain, content |
| State (hooks, contexts) | `src/hooks/` | data, domain, content |
| Data access (browser → Supabase, `/api`, storage) | `src/data/` | domain |
| Server (secrets, admin database) | `src/server/` | domain, content, data queries that take a client |
| Domain (pure game rules) | `src/domain/` | domain, content |
| Static content | `src/content/` | domain types |
| Database | `db/` | — |

Imports across folders use `@/…` (`@/` is `src/`); `../` imports are not allowed.

## Rules that matter most

- **Never trust the browser.** Coins, prices, purchases, unlocks, ratings, admin status and "who is calling" are decided on the server. Identify the caller with `authedUser()` (or the guest token), never from a `userId` in the body.
- **UI never touches the database.** Components get data from hooks; hooks call the data layer.
- **Domain code is pure:** no React, Supabase, `fetch`, `process.env` or unseeded randomness.
- **Server modules start with `import "server-only";`.** Secrets are read only on the server.
- **API errors** are `{ error }` with a real HTTP status, via `HttpError` (`src/server/apiServer.ts`).
- **Admin routes** use `requireAdmin()`; **cron routes** start with `cronAuthError()`.
- **Every table has RLS.** Server-only tables get RLS with no policies. `SECURITY DEFINER` functions pin `search_path` and are revoked from `anon`/`authenticated` unless the browser needs them.
- **No repeating work on Vercel** (crons, timers, database jobs calling the site): see "Free-plan limits" below.
- **No silent failures:** no `.catch(() => {})` without a comment saying why it's safe.
- **No `window.location.href` for internal navigation;** use `<Link>` / `router.push`.
- **"Today" is Eastern time;** use `currentDay()` in `src/domain/progression/missions.ts` rather than a new date helper.
- Constants for game numbers (`src/domain/types.ts`, `src/domain/progression/coins.ts`); no magic numbers in UI copy.
- **One source of truth:** every number, label, rule, route and look is defined once and imported (architecture-standards §7).
- **Looks come from the UI kit** (`src/components/kit/`): each role on screen is one part, the only place its font, size and shape are set; screens pass it placement only (react-standards §12).
- **Composition, not inheritance:** a family of variants is an interface in `domain/` with a registry; no `if (mode === "…")` outside that mode's files (architecture-standards §8).
- **Docs move with the code:** a folder's CLAUDE.md names every file in it, and `tests/config/folderDocs.test.ts` fails when one drifts (architecture-standards §9).

## Free-plan limits (read before adding anything that runs on its own)

Everything runs on free plans, and going over one takes the site down. On Dec 5, 2026 Vercel paused the site for a month: the bots ran on Vercel every 10 minutes and used 4h 14m of the Hobby plan's 4 hours of CPU per 30 days. Vercel's one-time grace period is used up, so a second pause means paying or waiting it out.

- **Vercel (Hobby): 4 hours of function CPU per rolling 30 days, about 8 minutes a day.** Normal traffic uses about 5.
  - No scheduled or repeating work on Vercel: no new `vercel.json` crons, no database job (`pg_cron`/`pg_net`) that calls the site, no browser code that pings an API on a timer. The existing crons (daily email, streak reminder, GM titles) are light; keep them that way.
  - Heavy work (simulating games, bots, backfills, batch jobs) runs in GitHub Actions (`scripts/bots/`, `.github/workflows/bots.yml`), never in an API route.
  - An API route does one player's request: read, check, write, answer. No loops over all players, no simulating many games.
  - Prefer static pages (`○` in the build output) over pages rendered on every request (`ƒ`).
  - After shipping anything that runs per request or on a schedule, check Vercel → Usage → Fluid Active CPU the next day.
- **GitHub Actions: free (the repo is public).** Still keep CI lean: it runs on pull requests only, and the bots about hourly. Run tests locally first (`npm run check`); CI is the backstop, not the test loop.
- **Supabase (free): 500 MB database, 5 GB egress a month, 200 realtime connections.** The database is about 40 MB (Dec 2026); `games` is the biggest table.
  - Bots are capped (`src/domain/pvp/botSchedule.ts`: games per day and per pass). Don't raise the caps without checking database growth.
  - Select only the columns you need; no unbounded `select *` on `games`, `coin_awards` or `funnel_events`.
  - Supabase access from Claude sessions is read-only (`select` only); the owner runs SQL changes.
- **Bots: few and quick.** A pass does a handful of games and returns; anything new the bots do goes through the same caps.
- **What starts the bots:** a cron-job.org job ("Courtside GM bots", the owner's account) POSTs to the workflow's `dispatches` endpoint every 59 minutes with `{"ref":"main"}` (GitHub's own schedule fired late or not at all, and `bots.yml` keeps one only for the nightly backfill). Hourly, not every 20 minutes, since Jan 1, 2027: each pass is a burst of database requests, and Supabase's free plan caps the log lines they make (1 GB a month); `BOT_PASSES_PER_DAY` (`src/domain/pvp/botSchedule.ts`) must match the job. It uses a fine-grained GitHub token (this repo, Actions read and write) that expires Dec 11, 2027: renew it there before then, or the bots stop. If the job ever goes missing or stops (cron-job.org can turn off a job that keeps failing), recreate it: POST to `https://api.github.com/repos/akottu/courtside-gm/actions/workflows/bots.yml/dispatches`, every 59 minutes, headers `Accept: application/vnd.github+json`, `Authorization: Bearer <token>`, `X-GitHub-Api-Version: 2022-11-28`, `Content-Type: application/json`, body `{"ref":"main"}`; a test run should return 204. It costs nothing on Vercel or Supabase beyond what each pass does. To check it's running, look for `workflow_dispatch` runs in the Actions tab (`gh run list --workflow bots.yml`).

## Words

- **Schema script / schema change:** a SQL script that adds or alters tables, columns, policies or functions.
- **Migration:** only moving a database to another environment or database system. Never call schema changes "migrations".

## Database changes

Read [db/CLAUDE.md](db/CLAUDE.md) first. Edit the area file in `db/schema/`, add a dated script in `db/changes/` for production, and update [db/DESIGN.md](db/DESIGN.md). Say in the PR whether the change script runs before or after the deploy.

## Docs

- [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md): layers, trust, where code goes
- [docs/standards/coding-standards.md](docs/standards/coding-standards.md): TypeScript, naming, errors, API routes, tests
- [docs/standards/react-standards.md](docs/standards/react-standards.md): components, pages, state, data loading, accessibility, styling, and the design details the owner checks (section 11: read it before any UI change)
- [docs/standards/testing-standards.md](docs/standards/testing-standards.md): how tests are written, organized and judged; read before adding a test
- [db/DESIGN.md](db/DESIGN.md): every table, who reads and writes it, run order
- [docs/standards/violations.md](docs/standards/violations.md): known gaps and the phase that fixes each one; don't add new ones
- [fixes.md](fixes.md): the phased improvement plan and its status
- [docs/dev-prod-setup.md](docs/dev-prod-setup.md): environments; [docs/live-pvp.md](docs/live-pvp.md): live PvP notes
