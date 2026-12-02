/**
 * Starting-state builders and small actions for the database trust tests of
 * db/schema/00-setup.sql, 06-social.sql and 09-site.sql (tests/db/setup,
 * tests/db/social, tests/db/site). Rows are written directly (as the database
 * owner, outside row-level security) with fresh ids, so tests never share data.
 */
import { randomUUID } from "node:crypto";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, type Caller } from "../db";

type Db = PGlite | Transaction;

/** A unique join code (matches.code and group_matches.code are unique). */
const code = () => randomUUID().slice(0, 8);

/** Starting state: a head-to-head match hosted by `hostId`, with `guestId` seated if given. */
export async function newMatch(db: Db, hostId: string, guestId: string | null = null): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into public.matches (code, category, host_id, host_name, guest_id, guest_name, status)
     values ($1, 'modern-day', $2, 'Host', $3, $4, $5) returning id`,
    [code(), hostId, guestId, guestId ? "Guest" : null, guestId ? "active" : "waiting"],
  );
  return r.rows[0].id;
}

/** Starting state: a group draft hosted by `hostId`, with the host seated. */
export async function newGroup(db: Db, hostId: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into public.group_matches (code, category, size, host_id, host_name)
     values ($1, 'modern-day', 4, $2, 'Host') returning id`,
    [code(), hostId],
  );
  await db.query(`insert into public.group_members (match_id, user_id, name) values ($1, $2, 'Host')`, [
    r.rows[0].id,
    hostId,
  ]);
  return r.rows[0].id;
}

export type FriendStatus = "pending" | "accepted" | "declined";

/** Starting state: a friendship row from `requester` to `addressee`. Returns its id. */
export async function newFriendship(
  db: Db,
  requester: string,
  addressee: string,
  status: FriendStatus = "pending",
): Promise<string> {
  const r = await db.query<{ id: string }>(
    "insert into public.friendships (requester_id, addressee_id, status) values ($1, $2, $3) returning id",
    [requester, addressee, status],
  );
  return r.rows[0].id;
}

/** The friendship rows between two players (either way round), as stored. */
export async function friendshipsBetween(db: Db, a: string, b: string) {
  const r = await db.query<{ id: string; requester_id: string; addressee_id: string; status: FriendStatus }>(
    `select id, requester_id, addressee_id, status from public.friendships
     where (requester_id = $1 and addressee_id = $2) or (requester_id = $2 and addressee_id = $1)`,
    [a, b],
  );
  return r.rows;
}

/** The friendship row with this id, or undefined once it's gone. */
export async function friendshipById(db: Db, id: string) {
  const r = await db.query<{ requester_id: string; addressee_id: string; status: FriendStatus }>(
    "select requester_id, addressee_id, status from public.friendships where id = $1",
    [id],
  );
  return r.rows[0];
}

/**
 * The action: `caller` runs public.<fn>(arg) the way supabase.rpc does (as that
 * role, in a transaction). Changes are kept only when `keep` is set (the
 * friend functions' effects are read back afterwards); otherwise rolled back.
 */
export async function rpc<T = Record<string, unknown>>(
  db: PGlite,
  caller: Caller,
  fn: string,
  arg: string | null,
  { keep = false }: { keep?: boolean } = {},
): Promise<T> {
  const sql = `select public.${fn}($1) as result`;
  if (!keep) {
    const r = await asCaller(db, caller, (tx) => tx.query<{ result: T }>(sql, [arg]));
    return r.rows[0].result;
  }
  return db.transaction(async (tx) => {
    const role = caller.as === "player" ? "authenticated" : caller.as === "visitor" ? "anon" : "service_role";
    const claims = caller.as === "player" ? { sub: caller.userId, role } : { role };
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await tx.exec(`set local role ${role}`);
    const r = await tx.query<{ result: T }>(sql, [arg]);
    return r.rows[0].result;
  });
}

/** Whether `role` holds `privilege` on public.<table> at all (table-level or any column). */
export async function hasTablePrivilege(db: Db, role: string, table: string, privilege: string): Promise<boolean> {
  // Column privileges exist only for select, insert, update and references.
  const columns = ["select", "insert", "update", "references"].includes(privilege.toLowerCase());
  const r = await db.query<{ ok: boolean }>(
    columns
      ? `select has_table_privilege($1, $2, $3) or has_any_column_privilege($1, $2, $3) as ok`
      : `select has_table_privilege($1, $2, $3) as ok`,
    [role, `public.${table}`, privilege],
  );
  return r.rows[0].ok;
}

/** Runs `sql` as `caller` and returns the error message it fails with, or null if it succeeded. */
export async function failureOf(
  db: PGlite,
  caller: Caller,
  sql: string,
  params: unknown[] = [],
): Promise<string | null> {
  try {
    await asCaller(db, caller, (tx) => tx.query(sql, params));
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Runs a select as `caller` and returns its rows (rolled back). */
export async function selectAs<T>(db: PGlite, caller: Caller, sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await asCaller(db, caller, (tx) => tx.query<T>(sql, params));
  return r.rows;
}

/** A visitor, the server, or a signed-in player. */
export const visitor: Caller = { as: "visitor" };
export const server: Caller = { as: "server" };
export const player = (userId: string): Caller => ({ as: "player", userId });
