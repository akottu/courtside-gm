# db/: the database layer

Supabase Postgres. What every table is for and who writes it: [DESIGN.md](DESIGN.md). Read it before changing anything here.

## Folders

- `schema/`: the database **as it is**, one file per area, run in number order on a fresh database. Edit these to describe the new state.
- `changes/`: dated scripts that bring **production** to the new state: `YYYY-MM-DD-N-what-it-does.sql`, run once, in order. Never edit one that has already run in production; write a new one.
- `seed/`: starting data (bots, CPU ratings, admins). Never commit a real email or a real player's id.
- `tools/`: read-only checks. Nothing in `tools/` writes.

The local Supabase stack for tests (`supabase/config.jsonc`) and the PGlite test database (`tests/helpers/db.ts`) are both built from `schema/` in number order, so a schema change is tested as written. Anything in a schema script that reaches outside the database (the `pg_cron` bot-tick job in `09-site.sql` calls the production site) must be switched off for them: see `supabase/local-only.sql`.

## Making a database change

1. Edit the area file in `schema/` (or add a new numbered file if it's a new area).
2. Write the matching `changes/` script for production.
3. Update `DESIGN.md`: the table's row, its readers and writers, and any new function.
4. In the PR, say which change script to run and whether it goes **before** the deploy (adds something the code needs) or **after** it (removes or locks down something the old code still uses).

## Rules

- **Every table has RLS enabled.** A table the browser never touches gets RLS with no policies.
- **Every table script revokes Supabase's default grants** (`revoke all on … from anon, authenticated`) and grants back only what the browser does. Prefer column grants over "update own row".
- **Policies are as narrow as the app needs,** named as a sentence ("Players read own bids"), and `to authenticated` unless signed-out visitors need them.
- **`SECURITY DEFINER` functions** set `search_path`, check the caller with `auth.uid()` when acting for them, `revoke all … from public, anon, authenticated`, then grant `execute` to exactly the roles that call them.
- **Safe to re-run:** `create table if not exists`, `create index if not exists`, `drop policy if exists` before `create policy`, `create or replace function`, constraint changes as drop-then-add, publication adds wrapped in an exception block.
- **Changes run in one transaction** (`begin; … commit;`) so a failure changes nothing.
- **A new game mode** must be added to `games_mode_valid` (and `matches_mode_valid` if it's head-to-head) before the code that saves it ships.
- **Lowercase SQL, `public.` prefix, indexes named `<table>_<columns>_idx`.** Index foreign keys that point at `profiles` or `auth.users`; account deletion cascades through them.
- **One-time data updates** check and record their id in `one_time_updates`.

## Words

These are **schema scripts** and **schema changes**. Never call them migrations: in this project "migration" means only moving a database to another environment or database system.
