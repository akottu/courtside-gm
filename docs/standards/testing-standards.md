# Testing standards

How tests are written, organized and judged in Courtside GM. General code rules are in [coding-standards.md](coding-standards.md); layers and trust are in [architecture-standards.md](architecture-standards.md).

A test proves that something a player or the server depends on works, and fails reliably when it doesn't. A test that can't fail doesn't belong here, and a count of tests is not a measure of how well the app is tested.

---

## 1. What a test is

- **Starting state → one action → ending state.** Each test builds a starting state, performs one action (the thing under test), and checks the ending state that action produced.
- **One action per test.** If a test needs two actions to say something, it's two tests (or one action whose starting state includes the first).
- **The name states exactly what's tested,** nothing more and nothing less: `a bid over your budget is refused (400) and nothing is stored`.

```ts
test("a player who can afford a pool buys it and pays its price", async () => {
  // Starting state
  const player = await db.player({ coins: 600, wins: 3 });
  // Action
  const res = await api.as(player).post("/api/purchase", { kind: "pool", id: "fan-favorites" });
  // Ending state
  assert.equal(res.status, 200);
  assert.deepEqual(await db.coinsAndPools(player), { coins: 500, pools: ["fan-favorites"] });
});
```

## 2. Every action gets three kinds of test

| Path | Meaning | Example (buying a pool) |
|---|---|---|
| **Happy** | Valid input, allowed: it works | Enough coins and wins: bought, coins taken once |
| **Sad** | Valid input, but not allowed or can't happen | Too few coins (402), pool still locked (403), already owned, someone else changed the balance first (409) |
| **Invalid input** | Malformed, missing, wrong type, out of range | No id, unknown pool, `"id": 5`, a `price` in the body (ignored) |

Every action in the [inventory](#7-the-test-inventory) has all three, or a written reason why one doesn't apply.

## 3. Test it the way a player uses it

- **Same entry point.** An API rule is tested through the route the browser calls; a screen through the page in a browser; a database rule through SQL as the role the app uses (`anon`, `authenticated`, `service_role`). Test an inner helper directly only when it holds real logic that's hard to reach from outside.
- **Same access.** If a player can't see or change something, the test checks that they can't, through row-level security and the routes, not by assuming it.
- **Assert what's seen or stored:** the HTTP status and `{ error }`, the rows in the database, the text on screen. Not which internal function was called.
- **Fake only what we can't run:** Google sign-in, email (Resend), the Anthropic API, Vercel. The database is real (see §6). Each fake lives in `tests/helpers/` and records what it was asked, so a test can check it.

## 4. A test must fail when its action is wrong

- **Before a test is accepted, break the behavior it covers and watch it fail.** Flip the check, remove the write, change the boundary. If it still passes, it isn't testing that behavior: fix it or delete it.
- **Not brittle:** assert outcomes, not incidental details (exact wording of unrelated text, internal call order, object key order).
- **Deterministic:** randomness only inside `withSeed`; the time is passed in (`now`) or frozen; nothing depends on the machine's time zone or on test order. A flaky test is fixed or deleted, never retried until it passes.

## 5. Bugs are fixed test-first

1. Write a test that fails **exactly the way the bug shows up** (same input, same wrong outcome).
2. Run it: it must fail, for that reason.
3. Fix the code until it passes, with every other test still passing.
4. Commit the test and the fix together.

A known bug we aren't fixing yet gets the **correct** test marked `{ todo: "violations.md: <entry>" }`, never a test that expects the wrong behavior.

## 6. Self-contained and idempotent

- **Each test builds its own starting state and owns its data:** its own users, matches and ids (generated per test). Nothing is shared between tests, and nothing is left behind that another test could see.
- **Any order, any number of times,** alone or with the whole suite, gives the same result.
- **The database is real and private to the test run,** built from `db/schema/` (the same scripts as production, run in number order):
  - **Database tests** (`tests/db/`) use **PGlite**, real Postgres in memory. Each file gets a fresh database from `db/schema/`, plus stubs for what Supabase provides (`auth.users`, `auth.uid()`, the `anon` / `authenticated` / `service_role` roles).
  - **API and browser tests** (`tests/api/`, `tests/e2e/journeys/`) use the **local Supabase stack** (Supabase CLI, `supabase start`): real Postgres, the data API and sign-in, loaded from `db/schema/`, wiped between runs. Tests create their own users through it and sign in as them; no Google.
  - **Never production.** No test reads or writes the production database or uses production keys.

## 7. The test inventory

`tests/INVENTORY.md` lists every action a player or the server can take, one row each. The action list comes from the code (`scripts/test/inventory.ts`): every API route operation, every page, every exported game rule, every hook (`use…` in `src/hooks`), every UI kit part, every database table and function. Each row has the test files that reach it (generated) and a **happy / sad / invalid** column written by people: `yes`, `missing`, or `n/a: <reason>`. A test that only uses an action as setup doesn't make its path `yes`. A check (`npm run test:inventory`, part of `npm run check` and CI) fails when the code has an action the inventory doesn't list, a row's action is gone, the generated column is stale, or a path is unclassified, so a new action shows up automatically. `npm run test:inventory -- --write` adds and removes rows. **Every PR that adds or changes an action updates its row.**

## 8. Organization

```
tests/
  unit/<area>/<action>.test.ts    game rules (src/domain): draft/, cpu/, missions/, unlocks/, simulation/, modes/
  config/<area>.test.ts           constants, data tables and content files agree with each other
  db/<area>/<action>.test.ts      constraints, row-level security, database functions (PGlite)
  ui/components/<folder>/<Part>.test.tsx, ui/hooks/<hook>.test.tsx
                                  components and hooks on a browser page (happy-dom), through tests/helpers/ui.tsx
  api/<route>/<op>.test.ts        each route operation: happy / sad / invalid (local Supabase)
  e2e/smoke/                      the app loads and a game can be played; fast
  e2e/journeys/<journey>.mjs      full player flows: sign in, play and save, buy, head-to-head, group draft
  helpers/                        starting-state builders, database setup, test sign-in, fakes
  INVENTORY.md                    every action and its tests
```

- **Every test file is in a directory:** nothing directly in `tests/` (`tests/config/testLayout.test.ts` checks it, since `npm test` only runs the layout's directories).
- **One action per file.** The file tests that action in every variety (happy, sad, invalid, edge values) so it's bulletproof. Related actions share a subdirectory.
- **Files stay small.** Shared setup goes in `tests/helpers/`, not copied between files.
- **Configuration tests are allowed, in `tests/config/` only.** They check that settings and data agree (every pool id in the unlock list is a real pool; the modes the code saves are the modes `db/schema` allows). They're labelled as configuration and never counted as behavior tests. A configuration test that only repeats a constant (`expect(SIZE).toBe(3)`) doesn't belong anywhere.
- **Golden tests** (pinned simulation output) live in `tests/unit/` next to the rule they pin. An intended change re-records them in the same commit, with a dated note saying why and what changed.
- **Component and hook tests** (`tests/ui/`) render with `render(t, <Part />)` or `renderHook(t, () => useThing())` from `tests/helpers/ui.tsx`: on a browser page (happy-dom), inside a fake Next.js router that records where the app navigated (`router.visits`), unmounted when the test ends. Assert what a player sees or gets, by role and text (`screen.getByRole("button", { name: "Sound on" })`), and what happened (a handler ran, the router went to `/dev-notes`), not a component's internals. `npm test` runs them in their own process, without the `react-server` condition the other tests use. Anything that reaches Supabase or our API is faked at the `data/` boundary, the way §3 fakes outside services.
- **Hooks that open something go inside a `describe`.** `npm test` runs many files in one process, and there a file's top-level `before()` runs before every file's tests and its `after()` only after all of them, so every file's database (about 250 MB) would be open at once. Wrapped in one `describe` per file, they open and close around that file's tests. `tests/config/testLayout.test.ts` checks it.
- **Tests are fast.** A test over 1 s or a file over 2 s (`npm run test:timing` flags them) needs a reason: fewer seeded runs that still fail under the mutation, results built once per file, or the work split across processes (as the golden tests are). The whole `npm test` should stay around half a minute.

## 9. Coverage

- **The target is action completeness:** every inventory row has its three paths. That's what a PR is judged on.
- **Line, branch and function coverage find gaps; they aren't the goal.** `npm run test:coverage` runs `npm test` with V8's coverage and checks each layer (`domain`, `server`, `data`, `hooks`, `components`, `app`, `api`, `content`) against its floor in `measures.json`. It counts every file in `src/`, not only the ones a test loads: a file no test reaches counts as wholly uncovered (how it's counted: architecture-standards §10). A PR that lowers a layer fails; one that raises it raises the floor in the same PR (`npm run measures -- --write`). An uncovered branch left after that is a deliberate, written choice.
- **Mutation testing** runs periodically, not on every PR (`npm run mutation`; `-- --write` records [MUTATION.md](../../tests/MUTATION.md) and the floor in `measures.json`): it changes the code on purpose and lists changes no test caught. Each surviving change is either a missing test or dead code. `npm run mutation -- src/domain/<folder>` tries one folder while you write its tests.

## 10. Commands

| Command | Runs |
|---|---|
| `npm test` | unit, configuration, database and UI tests (no Docker needed) |
| `npm run test:changed` | only the tests that reach a file changed since `main` (the quick loop while working; `npm test` before a commit) |
| `npm run test:timing` | `npm test` with each file's and test's time, slow ones flagged |
| `npm run test:isolated` | the same tests, one process per file (so a test can't pass on another file's leftovers) |
| `npm run test:api` | API tests against the local Supabase stack |
| `npm run test:e2e` | browser smoke tests against a running app (`BASE_URL`) |
| `npm run test:journeys` | browser journeys against the app and the local Supabase stack |
| `npm run test:coverage` | `npm test` with V8's coverage, then each layer's coverage against its floor (`measures.json`) |
| `npm run measures` | every measure against its limit (`-- --code` without coverage, `-- --write` to lock in what improved, `-- --files` to list the files behind the counts) |
| `npm run test:inventory` | checks the inventory lists every action in the code |

### What each kind of test needs

| Tests | Needs |
|---|---|
| unit, configuration, database, UI (`npm test`) | Node 22 only. Database tests use PGlite, in process; UI tests happy-dom |
| API, browser journeys | Docker (Docker Desktop or OrbStack) and the Supabase CLI, for the local Supabase stack |
| browser smoke test | A running build of the app and Playwright's Chromium (or the installed Google Chrome) |

CI (GitHub Actions) has Docker: the API tests and the full journey suite run there on pull requests labelled `full-ci` (`.github/workflows/ci-full.yml`); every other push gets only the quick check (`ci.yml`). Label any PR that touches the server, the API routes, the data layer, the database or a player's flow. Locally, run only the journeys for the flows you changed (see CLAUDE.md, "What to run before pushing").

## 11. Pull requests

- A PR that adds or changes behavior adds or updates the tests for that action and its inventory row.
- The PR description says what's tested, what's thin, and what's still missing. Honest, not a test count.

## Status

Adopted 2026-12-01. Built: the PGlite database setup (`tests/helpers/db.ts`, with Supabase's real role, `auth.uid()` and default-grant definitions, proven by `tests/db/supabase/`), the local Supabase stack (`supabase/config.jsonc` loads `db/schema/`; `tests/helpers/localSupabase.ts`), `npm run test:api` and its CI job. Also built: every test in the layout (`tests/config/testLayout.test.ts`), API tests for every route operation the old suite covered, the inventory and its check (`npm run test:inventory`), `test:changed` and `test:timing`. Also built: `npm run test:journeys` and its sign-in harness (`tests/helpers/journey.ts`). Built 2027-01-02: coverage per layer with floors (`npm run test:coverage`, `measures.json`), the component and hook tests (`tests/ui/`, `tests/helpers/ui.tsx`), hooks and UI kit parts in the inventory. Not built yet: tests for the paths the inventory lists as `missing`.
