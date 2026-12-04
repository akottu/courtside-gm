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
npm run check         # lint + typecheck + tests: run before every commit
npm run format        # Prettier (CI fails on unformatted code)
npm run build         # production build: run before a PR
npm run test:changed  # only the tests that reach what changed since main (quick loop)
npm run test:timing   # tests with per-file and per-test times, slow ones flagged
npm run test:isolated # the same tests, one process per file (what CI runs)
npm run test:inventory # tests/INVENTORY.md lists every action and how it's tested (--write to update)
npm run test:coverage # tests with a coverage report for src/
npm run test:api      # API tests against the local Supabase stack (supabase start first)
npm run test:e2e      # browser smoke test against a running app (BASE_URL, default :3000)
npm run test:journeys # browser journeys: starts the app on the local Supabase stack (supabase start first)
```

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, tests, build and the API tests on every push and PR, and the full browser journeys on PRs.

## What to run before pushing

- **Always:** `npm run check`. Also `npm run build` when pages or routes changed.
- **Journeys:** only the files for the flows you changed (`npm run test:journeys -- --dev <file>`), never the full suite: CI runs every journey on pull requests. Run one locally with `HEADED=1` to debug a journey that failed in CI.
- **Mutation-check a journey** only when you've just written a new one.

After changing any `src/content/pools/*.json`, run `npx tsx scripts/data/build-pool-data.ts` to regenerate `src/domain/players/poolData.generated.ts` (never edit it by hand; a test fails if it's stale).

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
- **No silent failures:** no `.catch(() => {})` without a comment saying why it's safe.
- **No `window.location.href` for internal navigation;** use `<Link>` / `router.push`.
- **"Today" is Eastern time;** use `currentDay()` in `src/domain/progression/missions.ts` rather than a new date helper.
- Constants for game numbers (`src/domain/types.ts`, `src/domain/progression/coins.ts`); no magic numbers in UI copy.

## Words

- **Schema script / schema change:** a SQL script that adds or alters tables, columns, policies or functions.
- **Migration:** only moving a database to another environment or database system. Never call schema changes "migrations".

## Database changes

Read [db/CLAUDE.md](db/CLAUDE.md) first. Edit the area file in `db/schema/`, add a dated script in `db/changes/` for production, and update [db/DESIGN.md](db/DESIGN.md). Say in the PR whether the change script runs before or after the deploy.

## Docs

- [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md): layers, trust, where code goes
- [docs/standards/coding-standards.md](docs/standards/coding-standards.md): TypeScript, naming, errors, API routes, tests
- [docs/standards/react-standards.md](docs/standards/react-standards.md): components, pages, state, data loading, accessibility, styling
- [docs/standards/testing-standards.md](docs/standards/testing-standards.md): how tests are written, organized and judged; read before adding a test
- [db/DESIGN.md](db/DESIGN.md): every table, who reads and writes it, run order
- [docs/standards/violations.md](docs/standards/violations.md): known gaps and the phase that fixes each one; don't add new ones
- [fixes.md](fixes.md): the phased improvement plan and its status
- [docs/dev-prod-setup.md](docs/dev-prod-setup.md): environments; [docs/live-pvp.md](docs/live-pvp.md): live PvP notes
