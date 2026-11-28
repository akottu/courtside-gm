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

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run check` | Lint, typecheck and tests (run before committing) |
| `npm run format` | Format with Prettier |
| `npm run build` | Production build |
| `npm test` | Tests only (`tests/*.test.ts`) |

CI runs lint, the Prettier check, typecheck, tests and the build on every pull request.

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

The app is layered: pages → UI components → hooks → data access, with API routes and server code on the server and pure game rules shared by both. Today most non-UI code is in `lib/`; it moves into layer folders in Phase 4 of the plan.

| Folder | Contents |
|---|---|
| `app/` | Pages (App Router) and `app/api/` server routes and cron jobs |
| `components/` | UI components |
| `lib/` | Hooks, data access, server code and game rules (to be split by layer) |
| `data/` | Player data and pool definitions (compiled into `src/domain/players/poolData.generated.ts` by `scripts/data/build-pool-data.ts`) |
| `db/` | Database: `schema/` (the tables, run in order), `changes/` (scripts for production), `seed/`, `tools/` (read-only checks), [DESIGN.md](db/DESIGN.md) |
| `tests/` | Tests |
| `scripts/` | Data generators, CPU tuning tools (`cpu-*.ts`, `scripts/cpu/tuning/`) and one-off maintenance scripts |
| `docs/` | Standards and design notes |

Before contributing, read:

- [docs/standards/architecture-standards.md](docs/standards/architecture-standards.md)
- [docs/standards/coding-standards.md](docs/standards/coding-standards.md)
- [docs/standards/react-standards.md](docs/standards/react-standards.md)
- [CLAUDE.md](CLAUDE.md), the short version, also used by Claude Code

## Deployment

Pushes to `main` deploy to production on Vercel. Scheduled jobs are listed in `vercel.json`. Database changes are applied by hand in the Supabase SQL Editor; a pull request that needs one says which script to run and whether it goes before or after the deploy.
