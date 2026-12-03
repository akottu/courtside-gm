/**
 * Starting-state builders and privilege reads for the database trust tests of
 * db/schema/04-matches.sql and db/schema/05-groups.sql (tests/db/matches/,
 * tests/db/groups/).
 *
 * Builders write as the database owner (the way the server's admin client
 * does, ignoring row-level security), so the rows stay for the rest of the
 * file. Every builder makes fresh ids and codes, so tests never share rows.
 */
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, type Caller } from "../db";

/** The error Postgres gives a role without the grant. */
export const PERMISSION_DENIED = /permission denied/;

/** A fresh join code (upper case, as the server makes them). */
export function newCode(): string {
  return randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

export type MatchSetup = Partial<{
  host: string;
  guest: string | null;
  invitee: string | null;
  status: string;
  visibility: string;
  mode: string | null;
  format: string;
  state: unknown;
  hostBidIn: boolean;
  guestBidIn: boolean;
}>;

/**
 * Starting state: a head-to-head match. Makes a host (and, unless `guest` is
 * null, a guest) when not given. Status defaults to `active`.
 */
export async function newMatch(
  db: PGlite,
  setup: MatchSetup = {},
): Promise<{ id: string; code: string; host: string; guest: string | null }> {
  const host = setup.host ?? (await newPlayer(db, "Host GM"));
  const guest = setup.guest === null ? null : (setup.guest ?? (await newPlayer(db, "Guest GM")));
  const code = newCode();
  const r = await db.query<{ id: string }>(
    `insert into public.matches
       (code, category, mode, format, visibility, status, host_id, host_name, guest_id, guest_name, invitee_id,
        state, host_bid_in, guest_bid_in)
     values ($1, 'modern-day', $2, $3, $4, $5, $6, 'Host GM', $7, $8, $9, $10, $11, $12)
     returning id`,
    [
      code,
      setup.mode === undefined ? "standard" : setup.mode,
      setup.format ?? "rounds",
      setup.visibility ?? "private",
      setup.status ?? "active",
      host,
      guest,
      guest ? "Guest GM" : null,
      setup.invitee ?? null,
      setup.state === undefined ? null : JSON.stringify(setup.state),
      setup.hostBidIn ?? false,
      setup.guestBidIn ?? false,
    ],
  );
  return { id: r.rows[0].id, code, host, guest };
}

/** Starting state: a bid in a match, as the server stores it. */
export async function placeMatchBid(
  db: PGlite,
  matchId: string,
  userId: string,
  bid: { turn?: number; amount?: number; passed?: boolean; list?: unknown } = {},
): Promise<void> {
  await db.query(
    "insert into public.match_bids (match_id, turn, user_id, passed, amount, list) values ($1, $2, $3, $4, $5, $6)",
    [
      matchId,
      bid.turn ?? 0,
      userId,
      bid.passed ?? false,
      bid.amount ?? 0,
      bid.list === undefined ? null : JSON.stringify(bid.list),
    ],
  );
}

export type GroupSetup = Partial<{
  host: string;
  hostPlays: boolean;
  status: string;
  visibility: string;
  mode: string;
  format: string;
  pace: string;
  size: number;
}>;

/**
 * Starting state: a group draft. Makes a host when not given and seats them
 * unless `hostPlays` is false. Status defaults to `active`.
 */
export async function newGroup(
  db: PGlite,
  setup: GroupSetup = {},
): Promise<{ id: string; code: string; host: string }> {
  const host = setup.host ?? (await newPlayer(db, "Group Host"));
  const code = newCode();
  const hostPlays = setup.hostPlays ?? true;
  const r = await db.query<{ id: string }>(
    `insert into public.group_matches
       (code, category, mode, format, pace, size, visibility, status, host_id, host_name, host_plays)
     values ($1, 'modern-day', $2, $3, $4, $5, $6, $7, $8, 'Group Host', $9)
     returning id`,
    [
      code,
      setup.mode ?? "playoff-run",
      setup.format ?? "sealed",
      setup.pace ?? "async",
      setup.size ?? 4,
      setup.visibility ?? "private",
      setup.status ?? "active",
      host,
      hostPlays,
    ],
  );
  const id = r.rows[0].id;
  if (hostPlays) await seat(db, id, host, "Group Host");
  return { id, code, host };
}

/** Starting state: a seat in a group for an account id or a guest id (`guest-…`). */
export async function seat(db: PGlite, groupId: string, userId: string, name = "Member"): Promise<void> {
  await db.query("insert into public.group_members (match_id, user_id, name) values ($1, $2, $3)", [
    groupId,
    userId,
    name,
  ]);
}

/** A guest id in the server's format. */
export function newGuestId(): string {
  return `guest-${randomUUID()}`;
}

/** The rows `caller` gets back from `sql` (rolled back afterwards). */
export async function rowsAs<T extends Record<string, unknown>>(
  db: PGlite,
  caller: Caller,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return asCaller(db, caller, async (tx) => (await tx.query<T>(sql, params)).rows);
}

/**
 * The browser roles' privileges on a table, from Postgres itself: a sorted list
 * like `["anon:select", "authenticated:select"]`. Column grants count (an
 * `update (col)` grant shows as `update`).
 */
export async function browserPrivileges(db: PGlite, table: string): Promise<string[]> {
  const r = await db.query<{ granted: string }>(
    `select role || ':' || priv as granted
       from unnest(array['anon', 'authenticated']) as role,
            unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) as priv
      where case when priv in ('select', 'insert', 'update', 'references')
                 then has_any_column_privilege(role, $1, priv)
                 else has_table_privilege(role, $1, priv) end
      order by 1`,
    [table],
  );
  return r.rows.map((row) => row.granted);
}
