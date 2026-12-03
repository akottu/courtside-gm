/**
 * Starting states, requests and outside-service fakes for the site API tests
 * (tests/api/poll, track, recap, unsubscribe, client-error, tournament,
 * franchise board/results/table, leaderboard-alert, pools, account), against
 * the local Supabase stack.
 *
 * Shared singletons (today's poll, this week's tournament and challenge, the
 * franchise month) are keyed by the clock. A test that touches one freezes the
 * clock (Date only) at `farOffInstant()`: a moment in a random year between
 * 2200 and 9999, so the day, week or month it reads is one no other test, and
 * no earlier run, has rows for. Whatever the instant, the test's outcome is the
 * same: nothing asserted depends on which day it is.
 */
import { randomInt, randomUUID } from "node:crypto";
import { mock } from "node:test";
import { NextRequest } from "next/server";
import { useLocalStack, type TestPlayer } from "./localSupabase";

const db = () => useLocalStack().admin;

export function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

// ── The clock ─────────────────────────────────────────────────────────────────

/**
 * A moment far from today: a random year from 2200 to 9999, on `month` (1-12,
 * random if not given) and `day` (1-28, random if not given), at `utcHour`:minute UTC.
 */
export function farOffInstant({
  month,
  day,
  utcHour = 17,
  minute = 0,
}: { month?: number; day?: number; utcHour?: number; minute?: number } = {}): Date {
  const year = randomInt(2200, 10000);
  return new Date(Date.UTC(year, (month ?? randomInt(1, 13)) - 1, day ?? randomInt(1, 29), utcHour, minute));
}

/** Runs `action` with the clock (Date only) frozen at `at`, then restores it. */
export async function frozenAt<T>(at: Date, action: () => Promise<T>): Promise<T> {
  mock.timers.enable({ apis: ["Date"], now: at });
  try {
    return await action();
  } finally {
    mock.timers.reset();
  }
}

// ── Requests ──────────────────────────────────────────────────────────────────

/** A GET as the browser sends it, with the player's token if any. A NextRequest (some routes read nextUrl). */
export function getReq(path: string, player?: TestPlayer | null, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: { ...(player ? { authorization: `Bearer ${player.token}` } : {}), ...headers },
  });
}

/** A POST with a raw or JSON body and any headers (user-agent, x-forwarded-for…). */
export function postReq(
  path: string,
  body: unknown,
  { player, headers = {} }: { player?: TestPlayer | null; headers?: Record<string, string> } = {},
): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(player ? { authorization: `Bearer ${player.token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** A browser id as src/data/track makes them: unique per call. */
export const newVid = () => `vid-${randomUUID()}`;

// ── Outside services ──────────────────────────────────────────────────────────

export interface FakeCall {
  url: URL;
  body: Record<string, unknown>;
}

/**
 * Runs `action` with requests to `host` answered by `respond` (never sent) and
 * recorded; every other request goes to the current fetch, so the local-only
 * guard stays. `env` is set for the action and restored afterwards.
 */
export async function withFakeService<T>(
  host: string,
  respond: (call: FakeCall) => unknown,
  env: Record<string, string>,
  action: (calls: FakeCall[]) => Promise<T>,
): Promise<T> {
  const current = globalThis.fetch;
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  const calls: FakeCall[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname !== host) return current(input, init);
    const raw = init?.body ?? (input instanceof Request ? await input.text() : null);
    const call = { url, body: raw ? (JSON.parse(String(raw)) as Record<string, unknown>) : {} };
    calls.push(call);
    return new Response(JSON.stringify(respond(call)), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  Object.assign(process.env, env);
  try {
    return await action(calls);
  } finally {
    globalThis.fetch = current;
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

/** An Anthropic Messages API answer with this text. */
export const anthropicReply = (text: string) => ({
  id: `msg_${randomUUID()}`,
  type: "message",
  role: "assistant",
  model: "claude-test",
  content: [{ type: "text", text }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 10 },
});

// ── Rows ──────────────────────────────────────────────────────────────────────

/** Ending state: the poll votes stored for a day, by voter. */
export async function pollVotes(day: string): Promise<{ voter: string; user_id: string | null; choice: number }[]> {
  const rows = check(await db().from("poll_votes").select("voter, user_id, choice").eq("poll", day), "poll_votes") as {
    voter: string;
    user_id: string | null;
    choice: number;
  }[];
  return rows.sort((a, b) => a.voter.localeCompare(b.voter));
}

/** Starting state: votes already cast on a day's poll by browsers of this test's own. */
export async function insertVotes(day: string, choices: (0 | 1)[]): Promise<string[]> {
  const vids = choices.map(() => newVid());
  check(
    await db()
      .from("poll_votes")
      .insert(choices.map((choice, i) => ({ poll: day, voter: `v:${vids[i]}`, choice }))),
    "poll_votes",
  );
  return vids;
}

/** Ending state: the funnel events stored for a browser id. */
export async function funnelEvents(vid: string) {
  return check(
    await db().from("funnel_events").select("vid, event, path, props, device").eq("vid", vid),
    "funnel_events",
  ) as { vid: string; event: string; path: string | null; props: Record<string, unknown>; device: string }[];
}

/** Tokens and quick players now live in localSupabase.ts (same behavior). */
export { localTokenFor, newSignedInPlayer as quickPlayer } from "./localSupabase";

/** The email address the local stack has for a player. */
export async function emailOf(id: string): Promise<string> {
  const { data, error } = await db().auth.admin.getUserById(id);
  if (error || !data.user?.email) throw new Error(`email of ${id}: ${error?.message}`);
  return data.user.email;
}
