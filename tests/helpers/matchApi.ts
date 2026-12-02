/**
 * Starting states and ending-state reads for the POST /api/match tests
 * (tests/api/match/), on the local Supabase stack. Every match is made fresh
 * for the test that uses it, with its own players.
 *
 * In a test file: useLocalStack() first, then watchRequests() (its fetch
 * wrapper sits on top of the local-only guard), then import the route.
 */
import { randomUUID } from "node:crypto";
import { DEFAULT_POOL, type CategoryId } from "@/domain/types";
import type { MatchRow } from "@/domain/pvp/pvp";
import { joinPatch } from "@/domain/pvp/pvpEngine";
import { localProfileNamed, post, useLocalStack, type TestPlayer } from "./localSupabase";

/** A pool every new player can play. */
export const OPEN_POOL: CategoryId = DEFAULT_POOL;

const admin = () => useLocalStack().admin;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

/** POST /api/match as `player` (or signed out). */
export const matchRequest = (body: unknown, player?: TestPlayer | null) => post("/api/match", body, player);

/** An opponent who exists (with a profile named `name`) but never signs in. */
export const opponentNamed = (name: string) => localProfileNamed(name);

/** Sets a player's display name, so a test can see it come back in a row or a notification. */
export async function nameProfile(id: string, name: string) {
  must(await admin().from("profiles").update({ display_name: name }).eq("id", id).select("id"), "name profile");
}

/**
 * Starting state: a match nobody has joined yet, hosted by `hostId`, and its
 * seed (as the create op stores them). `over` sets any other column.
 */
export async function waitingMatch(hostId: string, over: Partial<MatchRow> = {}): Promise<MatchRow> {
  const row = must(
    await admin()
      .from("matches")
      .insert({
        code: randomUUID().slice(0, 8).toUpperCase(),
        category: OPEN_POOL,
        format: "rounds",
        visibility: "private",
        host_id: hostId,
        host_name: "Host",
        ...over,
      })
      .select("*")
      .single(),
    "insert match",
  ) as MatchRow;
  must(
    await admin()
      .from("match_secrets")
      .insert({ match_id: row.id, seed: `seed-${row.id}` })
      .select("match_id"),
    "insert seed",
  );
  return row;
}

/** Starting state: `n` matches hosted by `hostId` with this status (no seeds: they're only counted). */
export async function manyMatches(hostId: string, n: number, status: MatchRow["status"]) {
  const rows = Array.from({ length: n }, () => ({
    code: randomUUID().slice(0, 8).toUpperCase(),
    category: OPEN_POOL,
    format: "rounds",
    host_id: hostId,
    host_name: "Host",
    status,
  }));
  must(await admin().from("matches").insert(rows).select("id"), "insert matches");
}

/**
 * Starting state: a round-by-round match between `hostId` and `guestId`, at the
 * first bid of the draft, exactly as joining it leaves it (the real joinPatch,
 * with the match's own seed).
 */
export async function activeMatch(hostId: string, guestId: string, over: Partial<MatchRow> = {}): Promise<MatchRow> {
  const waiting = await waitingMatch(hostId, { format: over.format ?? "rounds", mode: over.mode ?? null });
  const patch = joinPatch({ ...waiting, seed: `seed-${waiting.id}` }, guestId, "Guest");
  return must(
    await admin()
      .from("matches")
      .update({ ...patch, version: 1, ...over })
      .eq("id", waiting.id)
      .select("*")
      .single(),
    "start match",
  ) as MatchRow;
}

/** Ending state: the match as stored. */
export async function storedMatch(id: string): Promise<MatchRow> {
  return must(await admin().from("matches").select("*").eq("id", id).single(), "read match") as MatchRow;
}

/** Ending state: the matches a player hosts. */
export async function matchesHostedBy(hostId: string): Promise<MatchRow[]> {
  return must(await admin().from("matches").select("*").eq("host_id", hostId), "read matches") as MatchRow[];
}

/** Ending state: the bids stored for a match, oldest turn first. */
export async function bidsOf(matchId: string) {
  return must(
    await admin()
      .from("match_bids")
      .select("turn, user_id, passed, amount")
      .eq("match_id", matchId)
      .order("turn")
      .order("user_id"),
    "read bids",
  ) as { turn: number; user_id: string; passed: boolean; amount: number }[];
}

/** Ending state: a player's rating rows, by mode. */
export async function ratingsOf(userId: string) {
  return must(
    await admin().from("ratings").select("format, rating, wins, losses").eq("user_id", userId),
    "read ratings",
  ) as { format: string; rating: number; wins: number; losses: number }[];
}

// ── Watching the route's requests ───────────────────────────────────────────

/** What a request is about to be sent looks like. */
export interface Outgoing {
  method: string;
  /** The table or rpc path after /rest/v1/, e.g. "matches". */
  table: string;
  query: URLSearchParams;
  /** The JSON body, if any. */
  body: unknown;
}

interface RaceHook {
  when: (req: Outgoing) => boolean;
  competing: () => Promise<void>;
  busy: boolean;
  raced: number;
}

const inFlight = new Set<Promise<unknown>>();
const races = new Set<RaceHook>();
let watching = false;

/**
 * Wraps fetch once per file, so a test can (1) wait for the requests a route
 * fires and forgets (in-app notifications) before reading the database, and
 * (2) make a real competing write just before one of the route's requests goes
 * out (withRace). Keeps calling the fetch it wraps, so the local-only guard
 * stays in place. Tests in a file may run at once: each race is keyed to its
 * own match.
 */
export function watchRequests() {
  if (watching) return;
  watching = true;
  const inner = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const p = beforeSending(input, init).then(() => inner(input, init));
    inFlight.add(p);
    void p.then(
      () => inFlight.delete(p),
      () => inFlight.delete(p), // the caller sees the failure; this only stops counting it
    );
    return p;
  }) as typeof fetch;
}

async function beforeSending(input: RequestInfo | URL, init?: RequestInit) {
  if (races.size === 0) return;
  const url = new URL(input instanceof Request ? input.url : String(input));
  const restPrefix = "/rest/v1/";
  if (!url.pathname.startsWith(restPrefix)) return;
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const body = typeof init?.body === "string" ? jsonOrNull(init.body) : null;
  const req = { method, table: url.pathname.slice(restPrefix.length), query: url.searchParams, body };
  for (const hook of Array.from(races)) {
    if (hook.busy || !hook.when(req)) continue;
    hook.busy = true; // the competing write's own requests don't trigger it again
    try {
      await hook.competing();
    } finally {
      hook.busy = false;
    }
    hook.raced++;
  }
}

function jsonOrNull(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null; // not a JSON body: no race predicate looks at it
  }
}

/** Waits until no request is still in flight. */
export async function settled() {
  await new Promise((r) => setImmediate(r));
  while (inFlight.size > 0) {
    await Promise.allSettled(Array.from(inFlight));
    await new Promise((r) => setImmediate(r));
  }
}

/** Ending state: the in-app notifications a player has, after the route's fire-and-forget writes land. */
export async function notificationsOf(userId: string) {
  await settled();
  return must(
    await admin().from("in_app_notifications").select("type, title, link").eq("user_id", userId),
    "read notifications",
  ) as { type: string; title: string; link: string | null }[];
}

/**
 * Runs `action` while someone else writes first: each time a request `when`
 * matches is about to go out, `competing` runs (a real write with the admin
 * client), then the request is sent. Returns the action's result and how many
 * times the competing write ran. Needs watchRequests().
 */
export async function withRace<T>(
  when: (req: Outgoing) => boolean,
  competing: () => Promise<void>,
  action: () => Promise<T>,
): Promise<{ result: T; raced: number }> {
  if (!watching) throw new Error("withRace needs watchRequests() at the top of the file");
  const hook: RaceHook = { when, competing, busy: false, raced: 0 };
  races.add(hook);
  try {
    const result = await action();
    return { result, raced: hook.raced };
  } finally {
    races.delete(hook);
  }
}

/** The route's version-checked write to this match (`PATCH matches?id=eq.<id>&version=eq.<n>`). */
export const versionCheckedWrite = (matchId: string) => (req: Outgoing) =>
  req.method === "PATCH" &&
  req.table === "matches" &&
  req.query.get("id") === `eq.${matchId}` &&
  req.query.has("version");

/** A competing write: bumps the match's version as any other move would, changing `fields` too. */
export async function bumpMatch(matchId: string, fields: Partial<MatchRow> = {}) {
  const current = await storedMatch(matchId);
  must(
    await admin()
      .from("matches")
      .update({ ...fields, version: current.version + 1 })
      .eq("id", matchId)
      .select("id"),
    "competing write",
  );
}

/** A random id no match has. */
export const noSuchMatch = () => randomUUID();

/** Starting state (or a competing write): a bid already stored for this player and turn. */
export async function insertBid(matchId: string, userId: string, amount: number, turn = 0) {
  must(
    await admin()
      .from("match_bids")
      .insert({ match_id: matchId, turn, user_id: userId, passed: false, amount })
      .select("match_id"),
    "insert bid",
  );
}

/** A request that stores a bid for this match. */
export const bidInsert = (matchId: string) => (req: Outgoing) =>
  req.method === "POST" && req.table === "match_bids" && (req.body as { match_id?: string })?.match_id === matchId;
