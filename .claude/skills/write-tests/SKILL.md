---
name: write-tests
description: How to write, run and check tests in Courtside GM - unit, config, database (PGlite), API route and browser (Playwright, headless or visible) tests - plus the local setup and known pitfalls. Use whenever writing, changing, running, debugging or reporting on tests, fixing a bug test-first, or briefing an agent to write tests.
---

# Writing and running tests in Courtside GM

The rules are in `docs/standards/testing-standards.md`. Read it first; it wins over anything here. This skill is the how-to: commands, local setup, capabilities, and the problems this repo actually hits.

## Files in this skill

All in `.claude/skills/write-tests/`. Read the one that fits the test before writing it:

| File | Read it when |
|---|---|
| [browser.md](browser.md) | Writing or running a browser test (Playwright), running the smoke test headless or in a visible window, or running the app without Supabase |
| [database.md](database.md) | Writing a database test (PGlite), anything needing a real database, or setting up the local Supabase stack |
| [scripts/headed.mjs](scripts/headed.mjs) | Watching the smoke test in a visible Chrome window: `BASE_URL=http://localhost:3130 node .claude/skills/write-tests/scripts/headed.mjs` |

## The procedure

1. **Name the one action** under test and where a player triggers it: a game rule (`src/domain`), a database rule, an API route operation, or a page flow.
2. **Pick the directory** from the standards' layout (`tests/unit|config|db|api|e2e/...`). One action per file. Configuration checks only in `tests/config/`.
3. **Write the three paths** (happy, sad, invalid input), each as starting state → action → ending state, using builders from `tests/helpers/` so every test owns its data.
4. **Run it** (commands below) until it passes. Run it again in other time zones if it touches dates.
5. **Prove each test can fail:** break the behavior it covers, watch it fail for that reason, restore the code (see "Mutation check").
6. **Bug fix?** Write the failing test first, in the bug's own terms, then fix.
7. **Update `tests/INVENTORY.md`:** `npm run test:inventory -- --write` adds a new action's row and refreshes the Tests column; set its Happy / Sad / Invalid to `yes`, `missing` or `n/a: <reason>` honestly (a test that only uses the action as setup doesn't count). `npm run test:inventory` must pass.
8. **Check** with the checklist at the end, then report honestly. **Never commit**: leave the work uncommitted for the user to review.

## Running tests

| What | Command |
|---|---|
| Everything (unit, config, db, API) | `npm test` |
| One file | `npx tsx --conditions=react-server --test tests/<path>.test.ts` |
| Only tests reaching what changed since `main` | `npm run test:changed` (`-- --list` to just list; `-- --api` adds API tests) |
| Slowest files and tests | `npm run test:timing` (times are under full parallel load, so compare, don't quote) |
| Everything, one process per file (as CI runs) | `npm run test:isolated` |
| Coverage per layer, against the floors | `npm run test:coverage` (then `npm run measures -- --coverage --files` lists the least-covered files a test reaches) |
| Every measure against its limit | `npm run measures` (`-- --write` after a change that improved one; commit `measures.json`) |
| One UI test file | `npm test -- tests/ui/<path>.test.tsx` (the runner adds the browser page and the JSX settings) |
| Lint, typecheck, tests | `npm run check` (run before reporting) |
| Format | `npx prettier --write <files>`; CI runs `npm run format:check` |
| Browser smoke test | see [browser.md](browser.md) |

- **`--conditions=react-server` is required** for anything that imports `src/server/*` or `src/app/api/*`: those files start with `import "server-only"`, which throws without it. `npm test` already passes it.
- **Time zones:** anything about days, weeks or months must pass under `TZ=UTC`, `TZ=America/Los_Angeles` and `TZ=Asia/Kolkata`: `TZ=UTC npx tsx --conditions=react-server --test tests/<file>`.
- **Randomness:** only inside `withSeed(seed, () => ...)` from `@/domain/rng`. It's synchronous on purpose; an async callback is a type error and throws.
- **Clock:** prefer functions that take `now` (`dayStartUtc(now)`, `weekStartUtc(now)`, `monthStartUtc(now)`, `dailyTheme(now)`). For ones that still read the clock (`currentDay`, `currentWeek`, `currentMonth`), freeze it: `mock.timers.enable({ apis: ["Date"], now: new Date(iso) })` then `mock.timers.reset()` in `finally` (Node prints an "experimental" warning; harmless).
- **Fixtures:** real players come from `@/content/players.json`; real pool players from `getPool(id)` (`@/domain/players/pools`). A pool every new player has: `DEFAULT_POOL` (`modern-day`).

## Testing API routes

API tests call the real route handler against the local Supabase stack (real sign-in, real database): `tests/api/<route>/<op>.test.ts`, run by `npm run test:api` (`supabase start` first). How to set one up: [database.md](database.md), "Local Supabase stack: using it"; model file `tests/api/purchase/buyPool.test.ts`.

- `useLocalStack()` must run before the first route import (routes are imported in `before`): `getAdminClient()` (`src/server/supabaseAdmin.ts`) creates **one cached** client from the env it sets.
- After `useLocalStack()`, any request that isn't to 127.0.0.1/localhost throws, and the email, AI, cron-secret and site-address settings are cleared (`tests/api/setup/localOnly.test.ts`). A test that needs one (e.g. `CRON_SECRET`) sets it and restores it.
- Every test makes its own players and rows; API files run in parallel against one database. Never change rows a test didn't create; never `supabase db reset` while tests run.
- Starting state through `admin` (or the route, when that's what a player does first); ending state read back from the database, not only the response.
- Races ("someone else wrote first → 409"): wrap the current `fetch` and make a real competing `admin` write just before the route's conditional write goes out (see `withRace` in `tests/helpers/matchApi.ts`, `raceBefore` in `tests/helpers/economyApi.ts`, `withCompetingWrite` in `tests/helpers/groupApi.ts`). Never fake PostgREST responses.
- Guards (`tests/api/guards/`): every route is found by reading `src/app/api`; refused calls run with the database offline (`watchStack().offline` in `tests/helpers/guardsApi.ts`) and must send no write. The approved public list is read from `docs/standards/architecture-standards.md`; `KNOWN_GAPS` in `tests/helpers/guardsApi.ts` lists the tracked exceptions.
- Errors must be exactly `{ error: string }` with a 4xx/5xx status: `errorOf(res)`.
- Routes that read `request.nextUrl` (e.g. `/api/unsubscribe`) need a `NextRequest`, not a plain `Request`.
- A supabase-js read that throws is retried 3 times (1 s, 2 s, 4 s): to make the database fail, answer with an error response, don't throw.

## Component and hook tests

`tests/ui/components/<folder>/<Part>.test.tsx` and `tests/ui/hooks/<hook>.test.tsx`, on a browser page (happy-dom). Models: `tests/ui/components/kit/IconAction.test.tsx`, `tests/ui/hooks/useAsync.test.tsx`.

- Render through `tests/helpers/ui.tsx`: `render(t, <Part />)` or `renderHook(t, () => useThing(), { initialProps })`, with the test's `t` so it's unmounted when the test ends. Both sit inside a fake Next.js router: `router.visits` lists every navigation (`["push", "/dev-notes"]`); pass `path` / `search` for `usePathname` / `useSearchParams`.
- Find things the way a player does: `screen.getByRole("button", { name: "Sound on" })`, `getByText`. Act with `fireEvent`; wrap state changes that happen outside an event in `act(...)`; wait with `waitFor`.
- Timers: `mock.timers.enable({ apis: ["setTimeout"] })` with `t.after(() => mock.timers.reset())`, and `act(() => mock.timers.tick(ms))`.
- Run them through the runner (`npm test -- <file>`): it loads `tests/helpers/domGlobals.ts` first and points tsx at `tests/ui/tsconfig.json` (React's automatic JSX; the root tsconfig keeps Next's `"preserve"`), without the `react-server` condition. By hand: `TSX_TSCONFIG_PATH=tests/ui/tsconfig.json npx tsx --import ./tests/helpers/domGlobals.ts --test <file>`.
- A component or hook that reaches Supabase or our API: fake the `data/` function it calls, not Supabase itself, and record what it was asked.

## Database tests

Real Postgres in memory (PGlite) built from `db/schema/`, or the local Supabase stack for anything that goes through Supabase's API. Setup, stand-ins, what they get wrong, and per-test isolation: **[database.md](database.md)**.

## Browser tests

Playwright against a production build, headless by default or in a visible Chrome window to watch: **[browser.md](browser.md)**.

## Mutation check (proving a test can fail)

- Edit the code the test covers so the behavior is wrong (flip `<` to `<=`, drop the check, skip the write), run the test, confirm it fails **with a message about that behavior**, then undo the edit. Never leave the edit in.
- To show new tests catch a fix: `git stash push -- src` (removes your source changes), run the tests (they should fail), `git stash pop` (puts them back). Check `git status` afterwards. Untracked test files stay in place during the stash.
- A test that passes with the behavior broken is deleted or rewritten.

## Golden tests

Two goldens pin seeded results. Each script in `tests/helpers/` lists its games and plays one; its games are split into four parts (game i in part i % 4, `tests/helpers/goldenDigest.ts`), one test file per part, so the parts run in parallel. The recorded part digests and their dated re-record notes live in the script. `npx tsx tests/helpers/<script>.ts` prints all four part digests and the all-games digest from one play-through:

| Test | Script | Pins |
|---|---|---|
| `tests/unit/group/sealedDraftGolden.part<1-4>.test.ts` | `tests/helpers/groupGolden.ts` | 192 sealed group drafts and their brackets |
| `tests/unit/draft/cpuGameGolden.part<1-4>.test.ts` | `tests/helpers/cpuGameGolden.ts` | 480 CPU games, draft through series |

When a change is meant to alter results:

1. Confirm what changed: run a per-pool variant of the script (one digest per category) before and after (`git stash push -- src`), and check only the expected pools differ. If the change only adds a field to player objects, also hash with that key removed (a `JSON.stringify` replacer) to separate "new field" from "different results".
2. Re-record all four part digests in the script and add a dated note above them saying what changed and why.

## Writing tests with the agents

Two project agents (`.claude/agents/`) split the work; the main session runs them in this order and stays the only one that talks to the user:

1. **`test-writer`**, one action per run (several actions can run in parallel). It writes the tests, proves each fails when broken, and reports.
2. **`test-reviewer`** on the writer's files. It re-checks every test by mutation in a separate git worktree and gives keep / fix / delete verdicts.
3. If anything is "fix" or "delete": back to `test-writer` with the reviewer's findings, then `test-reviewer` again. Stop after two rounds and bring what's left to the user.
4. The main session verifies the bug claims, runs `npm run check`, and shows the user the diff and an honest summary. **Nothing is committed** until the user has seen that diff and says to commit it.

## Briefing an agent to write tests

Give it: this skill's name (it should read it and `docs/standards/testing-standards.md`), the one action or module, the target directory, the three paths, the run command, and these instructions: don't modify `src/`; don't commit or change git state; leave known bugs out of the tests (correct test marked `todo`) and report them with file:line, the input, what happens and what seems intended; report which of its tests are weak. Afterwards: check `git status` (agents sometimes leave probe files in `tests/`), run the file three times, verify its bug claims yourself before repeating them, and do the mutation check on a sample.

## Pitfalls seen in this repo

- **zsh:** `grep --include=*.ts` fails ("no matches found"). Quote it: `--include='*.ts'`, or drop it.
- **macOS has no `timeout` command.** For a command that might hang, run it in the background and poll, or add a per-call `Promise.race` timeout inside the script.
- **Heredocs with `$${...}`** (template literals for dollar amounts) can trip the shell safety check. Write the script to a file in the scratchpad and run that.
- **Stale `.next/types`:** after deleting or moving a route file, `tsc` reports missing modules under `.next/types/`. `rm -rf .next/types` fixes it.
- **Supabase isn't configured locally:** pages run, CPU games work, nothing saves, and `SiteHeader` renders nothing. See [browser.md](browser.md) for running with placeholder settings.
- **Ports:** pick an unused port per server (3123, 3130, 3150 have been used) and stop what you start: `pkill -f "next start -p <port>"`.
- **Docker:** Docker Desktop is the engine. Before anything that needs the local Supabase stack, check `docker info` answers; if not, Docker Desktop isn't running and the user has to start it.
- **`server-only` errors** ("This module cannot be imported from a Client Component module") mean the run is missing `--conditions=react-server`.
- **JSON can't carry `NaN`:** `JSON.stringify(NaN)` is `null`, so a request-body test with `NaN` actually sends `null`.

## Checklist before reporting

- [ ] Each test: one action, starting state → action → ending state, name says exactly what it checks.
- [ ] Happy, sad and invalid-input paths for the action (or a written reason one doesn't apply).
- [ ] Every new test failed when its behavior was broken (mutation check done).
- [ ] Self-contained: own data, any order, repeatable; deterministic (seeded, clock fixed, time zones checked).
- [ ] No constant-only tests outside `tests/config/`; no test expecting a known bug.
- [ ] `npm run check` and `npx prettier --check .` pass; inventory updated.
- [ ] Report says what's covered, what's thin, what's missing; bugs found are verified and listed. Nothing committed.
