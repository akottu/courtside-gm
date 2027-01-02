# Courtside GM

A basketball GM game in the browser. Bid on all-time NBA players from a themed pool, build a 5-man roster on a budget, and a simulated best-of-7 series decides who wins. Play the CPU, friends or strangers online, in a dozen modes, with daily themes, weekly challenges, coins, achievements and cosmetics.

Live at [courtsidegm.com](https://courtsidegm.com).

## Run it locally

Requires Node 22 (see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:3000
```

With no configuration, the game against the CPU plays start to finish. Sign-in, saved history, online play, coins and emails need Supabase (below).

For the API and browser-journey tests you also need, once:

- **Docker**: [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [OrbStack](https://orbstack.dev) (`brew install --cask orbstack`). Only one engine needs to be running.
- **Supabase CLI**: `brew install supabase/tap/supabase`. It runs a private local Supabase (database, API, sign-in) in Docker for the tests; see [docs/standards/testing-standards.md](docs/standards/testing-standards.md).

Neither is needed to run the game or `npm test`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run check` | Lint, typecheck, the inventory, the tests with coverage, and every measure against its limit (run before committing) |
| `npm run format` | Format with Prettier |
| `npm run build` | Production build |
| `npm test` | Unit, configuration, database and UI (component and hook) tests (no Docker needed) |
| `npm run test:changed` | Only the tests that reach what changed since `main` |
| `npm run test:timing` | Tests with per-file and per-test times |
| `npm run test:isolated` | The same tests, one process per file |
| `npm run test:inventory` | Checks `tests/INVENTORY.md` lists every action and how it's tested |
| `npm run test:coverage` | The tests with coverage, checked per layer against the floors in `measures.json` |
| `npm run mutation` | Mutation testing for `src/domain` (by hand, about an hour): `-- --write` records `tests/MUTATION.md` and its floor |
| `npm run measures` | Every measure (coverage, duplication, file sizes, mode branches, lint exceptions, docs…) against its limit; `-- --write` locks in what improved |
| `npm run test:api` | API tests against the local Supabase stack (`supabase start` first) |
| `npm run test:e2e` | Browser smoke test against a running app (`BASE_URL`) |
| `npm run test:journeys` | Browser journeys: starts the app on the local Supabase stack (`supabase start` first) |

CI runs the quick check (lint, the Prettier check, typecheck, the inventory, the unit, config, database and UI tests, and the measures read from the code) on every pull request; the API tests and browser journeys run on pull requests labelled `full-ci`. Vercel builds every pull request.

## Configuration

Copy `.env.local.example` to `.env.local` and fill in what you need. Every variable is described there. In short:

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign-in, saved games, online play |
| `SUPABASE_SERVICE_ROLE_KEY` | Server routes, cron jobs (secret; never in the browser) |
| `ANTHROPIC_API_KEY` | AI series recaps and GM titles (optional) |
| `RESEND_API_KEY`, `RESEND_FROM` | Emails |
| `CRON_SECRET` | Scheduled jobs; they refuse to run without it |
| `NEXT_PUBLIC_SITE_URL` | Links in emails |
| `NEXT_PUBLIC_GA_ID` | Google Analytics (optional) |

### Supabase

1. Create a project and put its URL and keys in `.env.local`.
2. In the SQL Editor, run every file in `db/schema/` in number order, then the seeds in `db/seed/`. Details: [db/DESIGN.md](db/DESIGN.md) §2.
3. Enable Google under Authentication → Providers, and set the Site URL to the origin you run on (e.g. `http://localhost:3000`).

Separate dev and prod environments: [docs/dev-prod-setup.md](docs/dev-prod-setup.md).

### AI recaps (optional)

With `ANTHROPIC_API_KEY` set, the results screen asks Claude for the series recap (marked "AI Recap"). The call happens server-side in `/api/recap`. Without a key, or on any failure, the game keeps the recap written locally by `src/domain/recap/narrative.ts`.

## How the code is organized

The app is layered: pages → UI components → hooks → data access, with API routes and server code on the server and pure game rules shared by both. ESLint enforces which layer may import which.

| Folder | Contents |
|---|---|
| `src/app/` | Pages (App Router), and `src/app/api/` server routes and cron jobs |
| `src/components/` | UI components, grouped by feature; `kit/` is the UI kit, the one place each look is set |
| `src/hooks/` | React state and contexts |
| `src/data/` | Browser calls to Supabase, our API and browser storage |
| `src/server/` | Server-only code: admin database, rewards, email, AI, game engines' writes |
| `src/domain/` | Pure game rules, shared by browser, server and tests |
| `src/content/` | Player data, pool definitions, dev notes (pools compile into `src/domain/players/poolData.generated.ts` via `scripts/data/build-pool-data.ts`) |
| `db/` | Database: `schema/` (run in order), `changes/` (scripts for production), `seed/`, `tools/`, [DESIGN.md](db/DESIGN.md) |
| `tests/` | `unit/`, `config/`, `db/` (PGlite), `ui/` (components and hooks, happy-dom), `api/` (local Supabase) and `e2e/` (browser); [INVENTORY.md](tests/INVENTORY.md) lists every action and how it's tested |
| `scripts/` | `data/` generators, `cpu/` CPU tuning tools, `bots/` the bot passes (run by GitHub Actions), `ops/` one-off maintenance, `test/` test tooling, `measures/` the measures and their ratchet |
| `docs/` | Standards and design notes |

Each folder under `src/` has a CLAUDE.md saying what it's responsible for, what it may import, and what each file holds; a test keeps them in step with the code.

## The rules in one screen

- **Layers:** pages → components → hooks → data; API routes → server; everything may use the pure game rules in `domain/`. ESLint refuses an import that goes the wrong way.
- **The server decides** coins, prices, unlocks, ratings and who is calling. The browser is never trusted.
- **One source of truth:** every number, label, rule and look is defined once and imported.
- **One home for every look:** each role on screen (a label, a button, a card, a board row) is one part in the UI kit, and screens pass it only placement.
- **Composition, not inheritance:** variants (modes now, other sports later) implement an interface in `domain/` and register in one place; screens don't branch on which one they have.
- **Every action is tested** on its happy, sad and invalid-input paths, and every test is shown to fail when its behaviour breaks.
- **The numbers only get better:** coverage, duplication, lint exceptions and the other measures in [architecture-standards §10](docs/standards/architecture-standards.md) each have a floor or ceiling in [`measures.json`](measures.json) that only moves the good way; `npm run check` fails when one slips, or when one improved and its limit wasn't moved (`npm run measures -- --write`); CI checks all of them but coverage.

Before contributing, read:

- [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md)
- [docs/standards/coding-standards.md](docs/standards/coding-standards.md)
- [docs/standards/react-standards.md](docs/standards/react-standards.md)
- [docs/standards/testing-standards.md](docs/standards/testing-standards.md)
- [CLAUDE.md](CLAUDE.md), the short version, also used by Claude Code

## Deployment

Pushes to `main` deploy to production on Vercel. Scheduled jobs are listed in `vercel.json`. Database changes are applied by hand in the Supabase SQL Editor; a pull request that needs one says which script to run and whether it goes before or after the deploy.
