# Coding standards

Rules for all TypeScript in Courtside GM. React-specific rules are in [react-standards.md](react-standards.md); layering and trust rules are in [architecture-standards.md](architecture-standards.md).

Enforced automatically where possible: `npm run check` (lint + typecheck + tests) and `npm run format:check` run in CI on every pull request.

---

## 1. Tooling

- **Formatting is Prettier's job.** Don't hand-format; run `npm run format`. Config: `.prettierrc.json` (print width 120).
- **Before every commit:** `npm run check`. Before a PR: also `npm run build`.
- **Node 22** (`.nvmrc`, `engines`).

## 2. TypeScript

- `strict` is on. Keep it on.
- **No `any`.** Use a real type, `unknown` plus a check, or a generic. The rare unavoidable `any` gets an `eslint-disable-next-line` with a reason.
- **Type data at the boundary.** Request bodies, Supabase rows and JSON are `unknown` until checked. Narrow with explicit checks (`typeof x === "number"`), not `as`.
- Prefer `type` unions over boolean flags for states (`"idle" | "saving" | "saved" | "error"`).
- Export types from the module that owns the concept; import them with `import type`.

## 3. Naming

| Thing | Style | Example |
|---|---|---|
| Component file and component | PascalCase | `PlayerCard.tsx` → `PlayerCard` |
| Hook | `use` + PascalCase | `useCoins.ts` |
| Other modules | camelCase | `poolUnlocks.ts` |
| Server-only modules | camelCase, `Server` suffix where it helps | `matchServer.ts` |
| Constants | UPPER_SNAKE | `STARTING_BUDGET`, `DAILY_COIN_CAP` |
| Types and interfaces | PascalCase | `SeriesResult` |
| Database tables and columns | snake_case | `coin_awards.user_id` |

Names say what a thing is for the player or the game, not how it's built (`DraftBudgetBar`, not `Header`). Two modules must not differ by one letter (`challenge.ts` vs `challenges.ts` is a known violation).

## 4. Files and functions

- **One concept per file.** A file over ~400 lines is a sign it holds several; split it.
- Functions do one thing. Over ~60 lines, look for pieces to extract.
- No commented-out code. Git keeps history.
- No dead code: delete unused exports, props and files.

## 5. Constants, not magic numbers

- Game numbers live in one place: `src/domain/types.ts` (`STARTING_BUDGET`, `ROSTER_SIZE`), `src/domain/progression/coins.ts` (`COINS`, `POOL_COST`), `src/server/rewards.ts` (`DAILY_COIN_CAP`).
- UI copy that states a rule ("$25 budget", "best-of-7") reads the constant, so it can't go stale.
- IDs that must match the database (bot accounts, special users) are named constants with a comment pointing at the schema script.

## 6. Errors and logging

- **Never swallow errors silently.** `.catch(() => {})` and empty `catch {}` are not allowed, except for genuinely optional browser APIs (`localStorage`, `navigator.clipboard`, `sessionStorage`), and those get a one-line comment saying so.
- Fire-and-forget work still logs failures: `.catch((e) => console.warn("[area] what failed:", e))`. (A shared logger replaces `console.*` in Phase 5.)
- Log prefixes name the area: `[purchase]`, `[gm-titles]`.
- Never log secrets, tokens or email addresses.

## 7. API routes

- Shape:
  ```ts
  export async function POST(request: Request) {
    const db = getAdminClient();
    if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
    try {
      const user = await authedUser(db, request);
      // validate input, call server/domain code
      return NextResponse.json(result);
    } catch (err) {
      if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
      console.error("[area] unexpected error:", err);
      return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
    }
  }
  ```
- **Errors are `{ error: string }` with a real HTTP status** (400 bad input, 401 not signed in, 403 not allowed, 404 not found, 409 conflict, 500 server). Throw `HttpError` from `src/server/apiServer.ts`.
- Error messages are plain sentences a player can read. No stack traces or database messages to the browser.
- Route handlers stay thin: auth, validate, call a function, respond. Game logic belongs in domain code, where it can be tested.
- Every route sets `export const runtime = "nodejs"` when it uses Node APIs or the admin client, and `dynamic = "force-dynamic"` when it must not be cached.

## 8. Database access

- Browser code uses `src/data/supabase.ts` and relies on RLS. Server code uses `getAdminClient()` (bypasses RLS) and must check permissions itself.
- One admin client: `getAdminClient()`. Don't call `createClient(url, serviceKey)` in a route.
- Supabase returns at most 1,000 rows per request. Any query that can return more paginates with `.range()`.
- Concurrent writes to the same row use a version check (`.eq("version", n)`) or compare-and-swap (`.eq("coins", old)`).

## 9. Time and randomness

- "Today" means **Eastern time** (the game's day rolls over at midnight Eastern). Use the shared helpers (`currentDay`, `currentWeek`, `weekStartUtc` in `src/domain/progression/missions.ts`); don't hand-roll timezone math.
- Randomness in game logic comes from `src/domain/rng.ts` so results can be replayed from a seed. (It becomes an explicit parameter instead of module state in Phase 5.)

## 10. Comments

- Comment **why**, not what. A comment explains a rule, a trade-off or a trap.
- Every exported function in domain and server code has a one-line doc comment.
- Every `eslint-disable` line includes the reason.

## 11. Tests

- Tests live in `tests/*.test.ts` and are picked up automatically (`node:test` via `tsx`).
- **Domain code gets tests.** A new rule, mode or reward comes with a test of its outcomes.
- "Golden" tests pin exact simulation output. When a balance change is intended, update the golden values in the same commit and say so in the message.
- A bug fix in domain code comes with a test that would have caught it.

## 12. Git

- Branch from the latest `main`; one topic per branch.
- One logical change per commit; the message says what changed and why.
- Database changes ship as a schema script in the same pull request as the code that needs them, with the run order stated in the PR description.

## 13. Words

- **Schema script / schema change**: a script that adds or alters tables, columns, policies or functions.
- **Migration**: only moving a database to another environment or another database system. Never use it for schema changes.
