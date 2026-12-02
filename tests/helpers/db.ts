/**
 * A real Postgres for database tests (PGlite: Postgres 17 in the test process),
 * built from db/schema/ exactly as production is described, on top of stand-ins
 * for what Supabase provides.
 *
 * The stand-ins are copied from Supabase itself (read out of the local stack,
 * `supabase start`, on 2026-12-01), not written from memory:
 * - roles `anon`, `authenticated` (no login) and `service_role` (no login,
 *   BYPASSRLS: the server's admin client ignores row-level security);
 * - `auth.uid()`, `auth.role()`, `auth.jwt()`, reading the JWT claims the same way;
 * - Supabase's default privileges: every new table, sequence and function in
 *   `public` is granted to anon, authenticated and service_role. That's why
 *   our scripts revoke, and why a script that forgets to shows up in tests;
 * - `auth.users` with Supabase's columns.
 * tests/db/supabase/standIns.test.ts proves they behave like Supabase.
 */
import { existsSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { PGlite, type Transaction } from "@electric-sql/pglite";

const SUPABASE_STAND_INS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;

  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;

  create table auth.users (
    instance_id uuid, id uuid primary key, aud varchar(255), role varchar(255), email varchar(255),
    encrypted_password varchar(255), email_confirmed_at timestamptz, invited_at timestamptz,
    confirmation_token varchar(255), confirmation_sent_at timestamptz, recovery_token varchar(255),
    recovery_sent_at timestamptz, email_change_token_new varchar(255), email_change varchar(255),
    email_change_sent_at timestamptz, last_sign_in_at timestamptz, raw_app_meta_data jsonb,
    raw_user_meta_data jsonb, is_super_admin boolean, created_at timestamptz default now(),
    updated_at timestamptz default now(), phone text, phone_confirmed_at timestamptz, phone_change text,
    phone_change_token varchar(255), phone_change_sent_at timestamptz, confirmed_at timestamptz,
    email_change_token_current varchar(255), email_change_confirm_status smallint, banned_until timestamptz,
    reauthentication_token varchar(255), reauthentication_sent_at timestamptz, is_sso_user boolean default false,
    deleted_at timestamptz, is_anonymous boolean default false
  );

  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid $$;
  create function auth.role() returns text language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.role', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
    )::text $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb $$;
  grant execute on function auth.uid(), auth.role(), auth.jwt() to anon, authenticated, service_role;
`;

/** Only the Supabase stand-ins, no schema (for testing the stand-ins themselves). */
export async function supabaseShell(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STAND_INS);
  return db;
}

/**
 * What the schema needs from Supabase's extensions that PGlite doesn't have.
 * db/schema/09-site.sql turns on pg_cron and pg_net and schedules the bot tick,
 * a job that calls the production site. In tests the extensions are skipped and
 * cron.schedule does nothing (a test database must never call production).
 */
const EXTENSION_STAND_INS = `
  create schema if not exists cron;
  create function cron.schedule(job_name text, schedule text, command text) returns bigint
    language sql as $$ select 0::bigint $$;
`;
const UNAVAILABLE_EXTENSION = /create extension if not exists (pg_cron|pg_net)\b[^;]*;/gi;

function schemaScripts(): { name: string; sql: string }[] {
  const dir = join(process.cwd(), "db/schema");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      sql: readFileSync(join(dir, name), "utf8").replace(UNAVAILABLE_EXTENSION, "-- (extension skipped in tests)"),
    }));
}

async function buildSchemaDb(): Promise<PGlite> {
  const db = await supabaseShell();
  await db.exec(EXTENSION_STAND_INS);
  for (const { sql } of schemaScripts()) await db.exec(sql);
  return db;
}

/**
 * A fresh database with every db/schema/ script applied in number order. One per
 * test file. The built database is saved once per change to the schema or these
 * stand-ins (a file in the OS temp folder named by their hash) and each test file
 * starts from a copy: ~0.4 s instead of ~2 s. Each copy is independent.
 */
/**
 * Each schema version saves a ~40 MB snapshot; without this they pile up (one per
 * schema edit or mutation run). Removes the others not used for 10 minutes; a
 * removed one is simply rebuilt if it's needed again.
 */
function removeOldSnapshots(keep: string) {
  const cutoff = Date.now() - 10 * 60_000;
  for (const name of readdirSync(tmpdir())) {
    const p = join(tmpdir(), name);
    if (p === keep || !/^courtside-gm-schema-[0-9a-f]+\.tar$/.test(name)) continue;
    try {
      if (statSync(p).atimeMs < cutoff && statSync(p).mtimeMs < cutoff) unlinkSync(p);
    } catch {
      // Another test process removed it first, or it vanished: nothing to clean up.
    }
  }
}

export async function schemaDb(): Promise<PGlite> {
  const hash = createHash("sha256")
    .update(SUPABASE_STAND_INS + EXTENSION_STAND_INS)
    .update(JSON.stringify(schemaScripts()))
    .digest("hex")
    .slice(0, 16);
  const snapshot = join(tmpdir(), `courtside-gm-schema-${hash}.tar`);
  if (!existsSync(snapshot)) {
    const built = await buildSchemaDb();
    const dump = await built.dumpDataDir("none");
    await built.close();
    // Write then rename, so test files starting at the same time never read half a file.
    const partial = `${snapshot}.${process.pid}.part`;
    writeFileSync(partial, Buffer.from(await dump.arrayBuffer()));
    renameSync(partial, snapshot);
    removeOldSnapshots(snapshot);
  }
  return new PGlite({ loadDataDir: new Blob([readFileSync(snapshot)]) });
}

/** Who a query runs as: a signed-in player, a signed-out visitor, or the server. */
export type Caller = { as: "player"; userId: string } | { as: "visitor" } | { as: "server" };

/**
 * Runs `fn` in a transaction as `caller` (role and JWT claims set the way
 * Supabase's API does), then rolls back: nothing the test does survives it.
 */
export async function asCaller<T>(db: PGlite, caller: Caller, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  let result: T | undefined;
  await db
    .transaction(async (tx) => {
      const role = caller.as === "player" ? "authenticated" : caller.as === "visitor" ? "anon" : "service_role";
      const claims = caller.as === "player" ? { sub: caller.userId, role } : { role };
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      await tx.exec(`set local role ${role}`);
      result = await fn(tx);
      await tx.rollback();
    })
    .catch((e: unknown) => {
      // PGlite signals a deliberate rollback by rejecting; anything else is a real error.
      if (!(e instanceof Error && /rollback/i.test(e.message))) throw e;
    });
  return result as T;
}

/**
 * Starting state helper: a new player (a row in auth.users, which the schema's
 * trigger turns into a profile). Ids are random, so tests never collide.
 */
export async function newPlayer(db: PGlite | Transaction, name = "Test GM"): Promise<string> {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
    id,
    `${id}@example.test`,
    JSON.stringify({ full_name: name }),
  ]);
  return id;
}
