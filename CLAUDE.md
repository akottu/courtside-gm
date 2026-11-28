# Courtside GM

A browser game for NBA fans. You're a GM with a budget: bid on all-time players from a themed pool against a CPU or other people, fill a 5-man roster, and a simulated best-of-7 series decides the winner. Around that: alternative modes (Blacktop, Full GM, Deficit, Mystery, Nomination, Sunk Cost, X-Factor, Downhill, Falling Price, Package Deal, Sealed List, Second Price, Gauntlet, Playoff Run, The Cut), a Franchise game, ratings against CPU levels (Rookie to Legend), online PvP and group drafts, daily themes, a daily poll and weekly challenges, coins, achievements, cosmetics, friends, chat and email.

## Stack

- Next.js 14 (App Router) + React 18 + TypeScript (strict) + Tailwind CSS
- Supabase: Postgres, auth (Google), Realtime, row-level security
- Vercel: hosting, cron jobs (`vercel.json`)
- Resend (email), Anthropic SDK (AI recaps and GM titles)
- Tests: `node:test` via `tsx`

## Commands

```bash
npm run dev           # local dev server
npm run check         # lint + typecheck + tests: run before every commit
npm run format        # Prettier (CI fails on unformatted code)
npm run build         # production build: run before a PR
```

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, tests and build on every PR.

After changing any `src/content/pools/*.json`, run `npx tsx scripts/data/build-pool-data.ts` to regenerate `src/domain/players/poolData.generated.ts` (never edit it by hand; a test fails if it's stale).

## Layers

Read [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md) before adding a file.

| Layer | Folder today | May import |
|---|---|---|
| Pages | `app/` | components, hooks, domain |
| UI | `components/` | hooks, domain types/helpers |
| State (hooks, contexts) | `lib/use*.ts`, `lib/*Context.tsx` | data, domain |
| Data access (browser → Supabase / `/api`) | `lib/*Client.ts`, `src/data/supabase.ts` | domain |
| API | `app/api/` | server, domain |
| Server (secrets, admin DB) | `lib/*Server.ts` and files with `import "server-only"` | domain, database |
| Domain (pure game rules) | the rest of `lib/` | domain only |
| Database | `db/` (see [db/CLAUDE.md](db/CLAUDE.md)) | — |

Target folders (`src/hooks`, `src/data`, `src/server`, `src/domain`) arrive in Phase 4 of `fixes.md`; until then put new code in today's folder for its layer.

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
- [db/DESIGN.md](db/DESIGN.md): every table, who reads and writes it, run order
- [docs/standards/violations.md](docs/standards/violations.md): known gaps and the phase that fixes each one; don't add new ones
- [fixes.md](fixes.md): the phased improvement plan and its status
- [docs/dev-prod-setup.md](docs/dev-prod-setup.md): environments; [docs/live-pvp.md](docs/live-pvp.md): live PvP notes
