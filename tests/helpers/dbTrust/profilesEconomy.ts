/**
 * Starting-state builders and privilege reads for the database trust tests of
 * db/schema/01-profiles.sql and db/schema/07-economy.sql (tests/db/profiles/,
 * tests/db/economy/).
 */
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { newPlayer } from "../db";

/** The error Postgres gives a role without the grant. */
export const PERMISSION_DENIED = /permission denied/;

/** The three roles Supabase's API runs as. */
export const API_ROLES = ["anon", "authenticated", "service_role"] as const;
export type ApiRole = (typeof API_ROLES)[number];

/**
 * Whether each API role holds `privilege` on a function (`public.fn(uuid)`) or
 * a table (`public.t`), read from Postgres itself.
 */
export async function privilegeByRole(
  db: PGlite,
  kind: "function" | "table",
  object: string,
  privilege: string,
): Promise<Record<ApiRole, boolean>> {
  const check = kind === "function" ? "has_function_privilege" : "has_table_privilege";
  const r = await db.query<Record<ApiRole, boolean>>(
    `select ${API_ROLES.map((role) => `${check}('${role}', $1, $2) as ${role}`).join(", ")}`,
    [object, privilege],
  );
  return { ...r.rows[0] };
}

/** Profile columns the tests set directly (as the database owner, so they persist for the file). */
export type ProfileFields = Partial<{
  display_name: string;
  avatar_url: string | null;
  username: string | null;
  coins: number;
  purchased_pools: string[];
  unlocked_pools: string[];
  gm_title: string | null;
  gm_title_reason: string | null;
  streak_count: number;
  streak_last_date: string | null;
  best_streak: number;
}>;

/** Starting state: a new player (through the sign-up trigger) whose profile has these values. */
export async function playerWith(db: PGlite, fields: ProfileFields = {}): Promise<string> {
  const id = await newPlayer(db);
  const keys = Object.keys(fields) as (keyof ProfileFields)[];
  if (keys.length > 0) {
    await db.query(`update public.profiles set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1`, [
      id,
      ...keys.map((k) => fields[k]),
    ]);
  }
  return id;
}

/** One profile's columns (dates as text), or undefined when there's no row. */
export async function profileOf<T extends Record<string, unknown>>(
  db: PGlite | Transaction,
  id: string,
  columns: string,
): Promise<T | undefined> {
  const r = await db.query<T>(`select ${columns} from public.profiles where id = $1`, [id]);
  return r.rows[0];
}

/** The Postgres error code of a rejected promise (e.g. 23505), or null if it resolved. */
export async function errorCodeOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
}
