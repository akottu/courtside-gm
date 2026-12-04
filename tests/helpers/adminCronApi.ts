/**
 * Shared setup for the admin, cron and bot-tick API tests (tests/api/admin,
 * tests/api/cron, tests/api/bots), against the local Supabase stack.
 *
 * Cron jobs and the admin reports act on everyone in the database, and other
 * API files run at the same time against the same database. So a test here:
 *  - scopes the route's view of a table to its own rows (withView: an extra
 *    `column=in.(ids)` filter on the route's reads and updates of that table;
 *    the database still answers), so a job only acts on the test's players;
 *  - or holds the route's writes (withView({ holdWrites })): reads reach the
 *    database, every write is answered with an error and recorded, for jobs
 *    that would otherwise change other tests' rows;
 *  - asserts only on rows and report entries it made itself.
 *
 * Call viewStack() at the top of the file, after useLocalStack() and before
 * importing a route: the route's Supabase client keeps the fetch it was made with.
 */
import { randomUUID } from "node:crypto";
import { buildBasis, type TitleStats } from "@/server/gmTitles";
import { useLocalStack, newSignedInPlayer, type TestPlayer } from "./localSupabase";

const db = () => useLocalStack().admin;

function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

// ── The route's view of the database ─────────────────────────────────────────

export interface StackView {
  /** table → [column, ids]: the route sees and updates only these rows of the table. */
  scope?: Record<string, [string, string[]]>;
  /**
   * table → [column, time]: the route sees only rows up to that time. For a job run on a
   * frozen far-off day: other files store future-dated rows while they run (production has
   * none), and a job that reads "since" a moment would otherwise see them.
   */
  until?: Record<string, [string, string]>;
  /** Every write (anything but GET/HEAD to the data API) is held: recorded and never sent to the database. */
  holdWrites?: boolean;
  /**
   * Tables whose held inserts are answered as if stored (201 with a new id for
   * each row), so a job that loops until enough rows are saved can finish.
   * Other held writes are answered with an error.
   */
  answerInserts?: string[];
  /**
   * With holdWrites: the tables (or "rpc/<function>", called with a POST even
   * when it only reads) whose writes still reach the database, e.g. the coin
   * ledger and award_coins_server for a payout test; they're recorded too
   * (`passed`). Keep them to rows the test owns (scope the reads that pick
   * whom to pay).
   */
  passWrites?: string[];
}

/** A write the route asked for under withView: held, or let through (passWrites). */
export interface HeldWrite {
  method: string;
  table: string;
  body: unknown;
}

let view: StackView | null = null;
let held: HeldWrite[] = [];
let passed: HeldWrite[] = [];
let installed = false;

/** Installs the view wrapper once per file (before importing a route). */
export function viewStack() {
  if (installed) return;
  installed = true;
  const rest = `${new URL(useLocalStack().apiUrl).origin}/rest/v1/`;
  const inner = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = input instanceof Request ? input.url : String(input);
    if (!view || !raw.startsWith(rest)) return inner(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const url = new URL(raw);
    const table = url.pathname.slice(new URL(rest).pathname.length);
    const write = method !== "GET" && method !== "HEAD";
    if (write && view.passWrites?.includes(table)) {
      const text = typeof init?.body === "string" ? init.body : null;
      passed.push({ method, table, body: text ? JSON.parse(text) : null });
    }
    if (view.holdWrites && write && !view.passWrites?.includes(table)) {
      const text = typeof init?.body === "string" ? init.body : null;
      const body: unknown = text ? JSON.parse(text) : null;
      held.push({ method, table, body });
      if (method === "POST" && view.answerInserts?.includes(table)) {
        const rows = (Array.isArray(body) ? body : [body]).map(() => ({ id: randomUUID() }));
        const one = new Headers(init?.headers).get("accept")?.includes("vnd.pgrst.object");
        return Response.json(one ? rows[0] : rows, { status: 201 });
      }
      return Response.json({ message: "The test held this write.", code: "TEST" }, { status: 400 });
    }
    const scope = view.scope?.[table];
    const until = view.until?.[table];
    if ((scope || until) && method !== "POST") {
      if (scope) url.searchParams.append(scope[0], `in.(${scope[1].join(",")})`);
      if (until) url.searchParams.append(until[0], `lte.${until[1]}`);
      return input instanceof Request ? inner(new Request(url, input), init) : inner(url.toString(), init);
    }
    return inner(input, init);
  }) as typeof fetch;
}

/** Runs `fn` with the route seeing the database through `v`. Returns its result, the writes it held and those it let through. */
export async function withView<T>(
  v: StackView,
  fn: () => Promise<T>,
): Promise<{ result: T; held: HeldWrite[]; passed: HeldWrite[] }> {
  if (!installed) throw new Error("withView needs viewStack() at the top of the file");
  view = v;
  held = [];
  passed = [];
  try {
    const result = await fn();
    return { result, held: held.slice(), passed: passed.slice() };
  } finally {
    view = null;
  }
}

// ── Requests ──────────────────────────────────────────────────────────────────

/** A GET to a route as the browser sends it, with the player's token if any. */
export function getAs(path: string, player?: TestPlayer | null): Request {
  return new Request(`http://localhost${path}`, {
    headers: player ? { authorization: `Bearer ${player.token}` } : {},
  });
}

/** A request from Vercel Cron: GET with `Authorization: Bearer <secret>`. */
export const cronRequest = (path: string, secret: string) =>
  new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${secret}` } });

// ── Starting states ───────────────────────────────────────────────────────────

const madeAdmins: string[] = [];

/** Starting state: a signed-in player with this display name, listed in `admins`. Remove with removeAdmins() in `after`. */
export async function newAdmin(name = "Test Admin"): Promise<TestPlayer> {
  const player = await newPlayer(name);
  check(await db().from("admins").insert({ user_id: player.id }), "admin");
  madeAdmins.push(player.id);
  return player;
}

/** Removes the admins rows this file made (and no others). */
export async function removeAdmins() {
  if (madeAdmins.length) check(await db().from("admins").delete().in("user_id", madeAdmins), "remove admins");
}

/** Starting state: these columns of a profile. */
export async function setProfile(id: string, columns: Record<string, unknown>) {
  check(await db().from("profiles").update(columns).eq("id", id), "profile");
}

/** Starting state: a new player (signed up, not signed in) with a display name and these profile columns. */
export async function newPlayer(name: string, columns: Record<string, unknown> = {}): Promise<TestPlayer> {
  const player = await newSignedInPlayer(name);
  await setProfile(player.id, { display_name: name, ...columns });
  return player;
}

/** The player's sign-in email, from the sign-in service. */
export async function emailOf(id: string): Promise<string> {
  const { data, error } = await db().auth.admin.getUserById(id);
  if (error || !data.user?.email) throw new Error(`email: ${error?.message}`);
  return data.user.email;
}

export interface GameRow {
  id?: string;
  user_id: string;
  played_at: string;
  mode?: string;
  category?: string;
  series_result?: string;
  user_won?: boolean;
  user_avg_rating?: number;
  cpu_avg_rating?: number;
  opponent_name?: string | null;
  cpu_tier?: string | null;
  rating_change?: number | null;
  challenge_week?: string | null;
}

/** Starting state: saved games, as public.games holds them. Returns their ids in order. */
export async function addGames(rows: GameRow[]): Promise<string[]> {
  const full = rows.map((r) => ({
    id: randomUUID(),
    mode: "cpu",
    category: "modern-day",
    series_result: "4-2",
    user_won: true,
    user_avg_rating: 80,
    cpu_avg_rating: 78,
    user_roster: [],
    cpu_roster: [],
    ...r,
  }));
  check(await db().from("games").insert(full), "games");
  return full.map((r) => r.id);
}

/** Ending state: these columns of a profile. */
export async function profileOf<T = Record<string, unknown>>(id: string, columns: string): Promise<T> {
  return check(await db().from("profiles").select(columns).eq("id", id).single(), "profile") as T;
}

/**
 * Starting state: the player's title basis set to what their stats give now
 * (streak 0), as if their title had just been made from these stats.
 */
export async function setCurrentBasis(id: string) {
  const raw = (
    check(await db().rpc("get_player_title_stats", { p_user_id: id }), "title stats") as Record<string, unknown>[]
  )[0];
  const stats = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, k === "display_name" || k === "fav_pool" ? v : Number(v)]),
  ) as unknown as TitleStats;
  await setProfile(id, { gm_title_basis: buildBasis(stats, 0) });
}

/** An instant, as ISO, `ms` before `at`. */
export const msBefore = (at: Date | number, ms: number) => new Date(+at - ms).toISOString();
