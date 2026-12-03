# Database tests

Part of the `write-tests` skill. Rules: `docs/standards/testing-standards.md` (§6: real database, private to the run, never production).

## Two ways to get a real database

| | PGlite (in memory) | Local Supabase stack |
|---|---|---|
| What | Real Postgres 17 compiled to run inside the test process | Real Supabase: Postgres, the data API (PostgREST) and sign-in (GoTrue), in Docker |
| For | `tests/db/`: constraints, triggers, row-level security, database functions, called with SQL | `tests/api/` and `tests/e2e/journeys/`: routes and pages, which talk to Supabase over HTTP |
| Needs | `@electric-sql/pglite` (dev dependency) | Docker and the Supabase CLI |
| Status | **Built:** `tests/helpers/db.ts` (`schemaDb`, `supabaseShell`, `asCaller`, `newPlayer`); proven by `tests/db/supabase/standIns.test.ts` | **Built:** `supabase/config.jsonc` loads `db/schema/`; `tests/helpers/localSupabase.ts` (`useLocalStack`, `newSignedInPlayer`, `post`, `errorOf`) |

**Never** point a test at the production project, and never use production keys.

## PGlite: using it (tests/db/)

```ts
import { before, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";

let db: PGlite;
before(async () => { db = await schemaDb(); });          // one database per file

test("…", async () => {
  const id = await newPlayer(db, "Jordan Baker");         // starting state (auth.users row → profile)
  const rows = await asCaller(db, { as: "player", userId: id }, (tx) =>   // action, as that player
    tx.query("select display_name from public.profiles where id = $1", [id]));
  // ending state …
});
```

- `schemaDb()` builds the database from every `db/schema/` file in order. The built copy is saved in the OS temp folder, named by a hash of the schema files and stand-ins, so only the first file per change pays the ~2 s build; others restore in ~0.4 s. Edit a schema file and the next run rebuilds.
- **Close the database:** `after(() => db.close())` in every file. An open PGlite can keep the test process alive (seen when running a single test with `--test-name-pattern`).
- `supabaseShell()` is the stand-ins without our schema (for testing the stand-ins).
- `asCaller(db, caller, fn)` runs `fn` in a transaction as `{ as: "player", userId }` (role `authenticated` + JWT claims), `{ as: "visitor" }` (`anon`) or `{ as: "server" }` (`service_role`, bypasses row-level security), then **rolls back**. Changes made directly with `db.query` (outside `asCaller`) stay for the rest of the file, so give every test its own ids (`randomUUID()`, `newPlayer`).
- Stand-ins were read out of the real local Supabase (2026-12-01): roles (`service_role` has BYPASSRLS), `auth.uid()` / `auth.role()` / `auth.jwt()` (they read both `request.jwt.claim.sub` and the `request.jwt.claims` JSON), Supabase's default grants on `public` (every new table, sequence and function granted to anon, authenticated, service_role), and `auth.users`' columns. To refresh them: `docker exec -i supabase_db_courtside-gm psql -U postgres -At -c "select pg_get_functiondef('auth.uid'::regproc)"` and `select * from pg_default_acl`.
- Extensions PGlite lacks: `pg_cron` and `pg_net` (`db/schema/09-site.sql`). `schemaDb()` skips their `create extension` lines and makes `cron.schedule` a no-op, so a test database never schedules the production bot-tick call.
- A permission check that "calling X fails" can pass for the wrong reason (a trigger function can't be called by hand at all). Check the privilege itself: `has_function_privilege('anon', 'public.fn()', 'execute')`, `has_table_privilege(...)`.

## PGlite from another process

`@electric-sql/pglite-socket` lets programs that speak the Postgres wire protocol connect to a PGlite database (the chat branch used it so its MCP server, a child process, could query the test database). It serves one connection at a time.

Running PostgREST on top of it (so API tests could avoid Docker) is **unproven**: PostgREST may need features a single-connection PGlite socket doesn't support, and sign-in would still need faking. Try it as an experiment before relying on it.

## This machine (checked 2026-12-01)

- Intel Mac (x86_64), macOS 14.
- **Docker Desktop** is installed and running (engine 29.4.3, 12 CPUs, 8 GB). `/usr/local/bin/docker` points to it and the active context is `desktop-linux`. Check with `docker info --format '{{.ServerVersion}} {{.OperatingSystem}}'`; if it fails, Docker Desktop isn't running (start it from Applications; that's the user's to do).
- OrbStack was installed and then removed (2026-12-01); Docker Desktop is the only engine. If another engine is ever added, run only one (`docker context ls` shows which `docker` uses).
- Docker Desktop's own `welcome-to-docker` container may be running; it belongs to the user, leave it.
- **Supabase CLI** 3.5.0 (`brew install supabase/tap/supabase`; Homebrew prints a "Tier 3" notice for Intel Macs, harmless).
- The local stack is configured (`supabase/config.jsonc`) and its images are downloaded. `supabase start` / `supabase stop`; `supabase status` shows it.

## Local Supabase stack: using it (tests/api/, tests/e2e/journeys/)

- `supabase start` (Docker Desktop must be running). It loads `db/schema/*.sql` in order, then `supabase/local-only.sql` (removes the production bot-tick cron job). `supabase db reset` rebuilds the database from scratch; `supabase stop` shuts it down.
- `npm run test:api` runs `tests/api/**`. CI runs the same in its own `api` job (`.github/workflows/ci.yml`).
- In a test file:

  ```ts
  import { before, test } from "node:test";
  import { errorOf, newSignedInPlayer, post, useLocalStack } from "../../helpers/localSupabase";

  const { admin } = useLocalStack();                     // points the app's Supabase settings at the local stack
  let POST: (r: Request) => Promise<Response>;
  before(async () => ({ POST } = await import("@/app/api/purchase/route")));   // import AFTER useLocalStack

  test("…", async () => {
    const player = await newSignedInPlayer();            // real account and real access token
    await admin.from("profiles").update({ coins: 600 }).eq("id", player.id);   // starting state
    const res = await POST(post("/api/purchase", { kind: "pool", id: "…" }, player));   // action
    // ending state: res.status / await errorOf(res), and the rows via `admin`
  });
  ```

- `useLocalStack()` reads the address and keys from `supabase status -o json` and **refuses any address that isn't 127.0.0.1 or localhost**. Never pass production settings to a test.
- No top-level `await` in test files (they compile as CommonJS): import routes in `before`.
- Every test makes its own players (`newSignedInPlayer`), so tests don't share data. Players are made straight in the local database by `local_test_new_player` (in `supabase/local-only.sql`, server role only) and get a token signed with the local stack's key (`localTokenFor`): the sign-in service takes ~0.5 s per account and overloaded when hundreds of tests started at once. Routes still check every token with the real sign-in service; `tests/api/setup/signIn.test.ts` shows a real password sign-in is treated the same.
- A test that freezes `Date` (`mock.timers`) still gets valid tokens: `localTokenFor` reads the real clock.
- The local database keeps every run's players and rows (about 1,100 accounts a run). Whole-table routes (admin analytics, backfill, the bot tick) slow down as it grows: `supabase db reset` clears it (it reloads `db/schema/` and `supabase/local-only.sql`).
- Local ports: API 54321, database 54322 (`postgresql://postgres:postgres@127.0.0.1:54322/postgres`), Studio 54323 (a web view of the local database).
- The CLI's start output suggests an experimental "new local stack". Don't switch without asking the user (it changes `supabase/config.jsonc`).
