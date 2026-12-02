# Database tests

Part of the `write-tests` skill. Rules: `docs/standards/testing-standards.md` (§6: real database, private to the run, never production).

## Two ways to get a real database

| | PGlite (in memory) | Local Supabase stack |
|---|---|---|
| What | Real Postgres 17 compiled to run inside the test process | Real Supabase: Postgres, the data API (PostgREST) and sign-in (GoTrue), in Docker |
| For | `tests/db/`: constraints, triggers, row-level security, database functions, called with SQL | `tests/api/` and `tests/e2e/journeys/`: routes and pages, which talk to Supabase over HTTP |
| Needs | `@electric-sql/pglite` (dev dependency) | Docker and the Supabase CLI |
| Status | Proven on the `chat-assistant` branch (`tests/dbHarness.ts`); not on `main` yet | **Tools installed, stack not configured yet** (2026-12-01): see "This machine" below |

**Never** point a test at the production project, and never use production keys.

## PGlite: building a database from `db/schema/`

The schema scripts are plain Postgres SQL (no extensions beyond the built-in `gen_random_uuid()`), but they rely on four things Supabase adds. Create stand-ins first, then run every file in `db/schema/` in name order, then `db/seed/bots.sql` if the test needs the bot accounts.

```ts
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
await db.exec(SUPABASE_STAND_INS);
for (const file of readdirSync("db/schema").sort()) await db.exec(readFileSync(join("db/schema", file), "utf8"));
```

What the stand-ins must provide, and where the `chat-assistant` version falls short:

| Supabase piece | Used by our scripts | Stand-in | Must match Supabase on |
|---|---|---|---|
| `auth.users` | 12 references; a trigger creates `profiles` rows from it | A table with Supabase's columns (`id`, `email`, `raw_user_meta_data`, …) | Column names the trigger reads |
| `auth.uid()` | 26, in row-level security policies | A function returning the current user's id | **How it reads the user.** Supabase reads the JWT claims (`request.jwt.claims` JSON, `sub`); the chat version reads `request.jwt.claim.sub`. Copy Supabase's definition. |
| `anon`, `authenticated`, `service_role` | ~180 grants and policies | Roles with those names | **`service_role` must have `bypassrls`** (the chat version doesn't), and `anon` / `authenticated` are `nologin` |
| Default privileges | Our scripts `revoke all … from anon, authenticated` because Supabase grants every new table to them | **Missing in the chat version.** Add `alter default privileges in schema public grant all on tables to anon, authenticated, service_role` (and sequences, functions), as Supabase does | Without it, a script that forgot a `revoke` passes in tests and is exposed in production |
| Realtime publication | `10-realtime.sql` | None needed: the script catches the error on plain Postgres | n/a |

Copy these definitions from Supabase's published setup SQL rather than writing them from memory, and keep a test in `tests/db/` that proves the stand-ins behave like Supabase (e.g. a table created without a `revoke` is readable by `anon`; `service_role` ignores policies; `auth.uid()` returns the id set in the claims).

Postgres versions: PGlite is 17. Production's version should be confirmed in the Supabase dashboard; differences rarely matter for our SQL.

## PGlite: acting as a user

```sql
select set_config('request.jwt.claims', '{"sub":"<user uuid>","role":"authenticated"}', true);
set local role authenticated;   -- inside a transaction; row-level security now applies
-- … the action …
reset role;
```

Use `anon` for signed-out visitors and `service_role` for what the server does (`getAdminClient()` uses the service role key).

## PGlite: isolation

- Build the schema **once per test file** (it takes a moment), then give each test its own data: generate user ids per test, insert into `auth.users`, and only read rows that test created.
- For a clean slate per test, wrap the test in a transaction and roll it back, or snapshot after the schema load (`db.dumpDataDir()`) and start each test from the snapshot.
- Don't share a PGlite instance across files.

## PGlite from another process

`@electric-sql/pglite-socket` lets programs that speak the Postgres wire protocol connect to a PGlite database (the chat branch used it so its MCP server, a child process, could query the test database). It serves one connection at a time.

Running PostgREST on top of it (so API tests could avoid Docker) is **unproven**: PostgREST may need features a single-connection PGlite socket doesn't support, and sign-in would still need faking. Try it as an experiment before relying on it.

## This machine (checked 2026-12-01)

- Intel Mac (x86_64), macOS 14.
- **Docker Desktop** is installed and running (engine 29.4.3, 12 CPUs, 8 GB). `/usr/local/bin/docker` points to it and the active context is `desktop-linux`. Check with `docker info --format '{{.ServerVersion}} {{.OperatingSystem}}'`; if it fails, Docker Desktop isn't running (start it from Applications; that's the user's to do).
- OrbStack was installed and then removed (2026-12-01); Docker Desktop is the only engine. If another engine is ever added, run only one (`docker context ls` shows which `docker` uses).
- Docker Desktop's own `welcome-to-docker` container may be running; it belongs to the user, leave it.
- **Supabase CLI** 3.5.0 (`brew install supabase/tap/supabase`; Homebrew prints a "Tier 3" notice for Intel Macs, harmless).
- `supabase init` has **not** been run; the repo has no `supabase/` folder yet, and `supabase start` has never pulled its images (a few GB on first run).

## Local Supabase stack (tools installed, not configured yet)

To set it up:

1. `supabase init` (once) and point its database setup at `db/schema/` (the CLI expects its own `supabase/migrations` folder; map ours to it rather than renaming, per `fixes.md` "Deferred"). Never call these "migrations" in our docs: they're schema scripts.
2. `supabase start` prints a local URL, anon key and service role key. Use those for `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in tests only.
3. `supabase db reset` rebuilds the database from the schema scripts (between runs).
4. Test users: create them with the admin API (`auth.admin.createUser` with the local service role key) and sign them in with email and password, so no Google is involved. A browser journey signs in by giving the page that user's session.
5. Each test creates its own users and rows; nothing depends on another test's data.

Update this file and the status table once it works.
