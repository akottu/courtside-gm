/**
 * The main write routes check their input and refuse stale writes, using the
 * real route handlers with a signed-in caller and a fake Supabase.
 *
 * The fake is the network: supabase-js makes real HTTP requests through the
 * global fetch, and `backend` answers them from per-test handlers keyed by
 * "METHOD table" (or "POST rpc/<fn>"). Every request is recorded; one with no
 * handler is answered with a 500 and fails the test in afterEach.
 *
 * Needs `--conditions=react-server` (route files import "server-only"), which
 * `npm test` passes. "No credentials → 401" is covered in apiGuards.test.ts.
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { POST as purchase } from "@/app/api/purchase/route";
import { POST as match } from "@/app/api/match/route";
import { POST as group } from "@/app/api/group/route";
import { POST as franchise } from "@/app/api/franchise/route";
import { claimLot } from "@/server/franchiseServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { POST as notifications } from "@/app/api/notifications/route";
import { POST as rewards } from "@/app/api/games/rewards/route";
import { POST as referral } from "@/app/api/account/referral/route";
import { POST as puzzleAttempt } from "@/app/api/perfect-team/attempt/route";
import { POST as higherLower } from "@/app/api/higher-lower/route";
import { dailyRunSeed, higherLowerRun, type Guess } from "@/domain/modes/higherLower";
import { currentDay } from "@/domain/progression/missions";
import { parsePuzzleId, poolPuzzleId, puzzlePlayers, puzzleStartRating } from "@/domain/modes/perfectPuzzles";
import { bestTeam, PERFECT_BUDGET } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";
import { createDraft } from "@/domain/draft/draft";
import { createGroupDraft, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import type { MatchRow } from "@/domain/pvp/pvp";
import { getPool } from "@/domain/players/pools";
import { POOL_CONDITIONS, getPoolCost } from "@/domain/progression/poolUnlocks";
import { RINGS } from "@/domain/progression/cosmetics";
import { franchiseMonth, franchisePlayers, dayOfMonth } from "@/domain/modes/franchise";
import { withSeed } from "@/domain/rng";
import type { CategoryId } from "@/domain/types";

const SUPABASE_URL = "http://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const CAROL = "33333333-3333-4333-8333-333333333333";
const TOKENS: Record<string, string> = { "token-alice": ALICE, "token-bob": BOB, "token-carol": CAROL };
const MATCH_ID = "44444444-4444-4444-8444-444444444444";
const GROUP_ID = "55555555-5555-4555-8555-555555555555";
const POOL: CategoryId = "hall-of-fame";

// ── The fake backend ─────────────────────────────────────────────────────────

interface Call {
  method: string;
  /** "matches", or "rpc/award_coins_server". */
  table: string;
  query: URLSearchParams;
  body: unknown;
}
type Reply =
  unknown[] | { rows?: unknown[]; count?: number; status?: number; error?: { code?: string; message: string } };
type Handler = (call: Call) => Reply;

const handlers = new Map<string, Handler>();
const calls: Call[] = [];
const unexpected: string[] = [];

const backend = {
  on(key: string, reply: Reply | Handler) {
    handlers.set(key, typeof reply === "function" ? reply : () => reply);
  },
  /** The calls to `key` ("PATCH matches"), in order. */
  calls(key: string) {
    return calls.filter((c) => `${c.method} ${c.table}` === key);
  },
  writes() {
    return calls.filter((c) => c.method !== "GET" && c.method !== "HEAD");
  },
};

/** A PostgREST filter's value: `eq(call, "id")` for `?id=eq.<value>`. */
const eq = (call: Call, column: string) => call.query.get(column)?.replace(/^eq\./, "");

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.origin !== SUPABASE_URL) throw new Error(`unexpected network call: ${req.url}`);
  if (url.pathname === "/auth/v1/user") {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const id = TOKENS[token];
    if (!id) return Response.json({ code: 401, msg: "invalid JWT" }, { status: 401 });
    return Response.json({ id, aud: "authenticated", role: "authenticated", email: `${id}@example.test` });
  }
  const table = url.pathname.replace(/^\/rest\/v1\//, "");
  const text = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
  const call: Call = { method: req.method, table, query: url.searchParams, body: text ? JSON.parse(text) : null };
  calls.push(call);
  const handler = handlers.get(`${req.method} ${table}`);
  if (!handler) {
    unexpected.push(`${req.method} ${table}?${url.searchParams}`);
    return Response.json({ message: "no fake for this request" }, { status: 500 });
  }
  const reply = handler(call);
  const r = Array.isArray(reply) ? { rows: reply } : reply;
  if (r.error) return Response.json(r.error, { status: r.status ?? 400 });
  const rows = r.rows ?? [];
  const headers = new Headers({ "content-range": `0-${Math.max(0, rows.length - 1)}/${r.count ?? rows.length}` });
  if (req.method === "HEAD") return new Response(null, { status: 200, headers });
  // .single() asks for one object; anything else gets the array.
  if (req.headers.get("accept")?.includes("vnd.pgrst.object")) {
    if (rows.length !== 1) return Response.json({ code: "PGRST116", message: "not one row" }, { status: 406 });
    return Response.json(rows[0], { headers });
  }
  return Response.json(rows, { status: r.status ?? 200, headers });
}) as typeof fetch;

afterEach(() => {
  const surprises = unexpected.splice(0);
  handlers.clear();
  calls.length = 0;
  assert.deepEqual(surprises, [], "requests the test didn't expect");
});

// ── Helpers ──────────────────────────────────────────────────────────────────

type Route = (request: Request) => Promise<Response>;

function call(route: Route, body: unknown, token = "token-alice", headers: Record<string, string> = {}) {
  return route(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/** Asserts the response is `{ error: string }` with `status`, and returns the message. */
async function expectError(res: Response, status: number): Promise<string> {
  const json = (await res.json()) as Record<string, unknown>;
  assert.equal(res.status, status, `status (body: ${JSON.stringify(json)})`);
  assert.equal(typeof json.error, "string", "errors are { error: string }");
  assert.deepEqual(Object.keys(json), ["error"]);
  return json.error as string;
}

function profile(coins: number, owned: { pools?: string[]; cosmetics?: string[] } = {}) {
  return {
    coins,
    purchased_pools: owned.pools ?? [],
    purchased_cosmetics: owned.cosmetics ?? [],
    unlocked_pools: [],
  };
}

function matchRow(over: Partial<MatchRow> = {}): MatchRow {
  const state = withSeed("api-test", () => createDraft(POOL, getPool(POOL), ["user", "cpu"]));
  return {
    id: MATCH_ID,
    code: "ABCDEF",
    category: POOL,
    format: "rounds",
    visibility: "private",
    round_deadline: null,
    host_id: ALICE,
    guest_id: BOB,
    host_name: "Alice",
    guest_name: "Bob",
    status: "active",
    state,
    turn: 0,
    host_bid_in: false,
    guest_bid_in: false,
    host_ready: false,
    guest_ready: false,
    host_misses: 0,
    guest_misses: 0,
    host_cpu: false,
    guest_cpu: false,
    series: null,
    winner_id: null,
    host_rating_change: null,
    guest_rating_change: null,
    version: 7,
    last_move_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    ...over,
  } as MatchRow;
}

/** The match as stored: the row, and its seed in match_secrets. */
function storeMatch(row: MatchRow) {
  backend.on("GET matches", [row]);
  backend.on("GET match_secrets", [{ seed: "seed-1" }]);
}

function groupRow(over: Record<string, unknown> = {}) {
  return {
    id: GROUP_ID,
    code: "GHIJKL",
    category: POOL,
    size: 2,
    host_id: ALICE,
    host_plays: true,
    status: "waiting",
    visibility: "private",
    pace: "async",
    format: "sealed",
    mode: null,
    list_deadline: null,
    round_deadline: null,
    custom_deadline: null,
    state: null,
    gauntlet: null,
    version: 3,
    last_move_at: new Date().toISOString(),
    ...over,
  };
}

const member = (userId: string, name: string) => ({
  user_id: userId,
  name,
  submitted: false,
  bid_turn: null,
  misses: 0,
  cpu: false,
  joined_at: new Date().toISOString(),
});
const MEMBERS = [member(ALICE, "Alice"), member(BOB, "Bob")];

function groupState(rounds: boolean): GroupState {
  return withSeed("api-test", () => {
    const draft = createGroupDraft(
      POOL,
      getPool(POOL),
      MEMBERS.map((m) => ({ userId: m.user_id, name: m.name })),
    );
    return rounds ? startGroupRounds(draft) : draft;
  });
}

function storeGroup(row: Record<string, unknown>, members = MEMBERS) {
  backend.on("GET group_matches", [row]);
  backend.on("GET group_members", members);
}

// ── /api/purchase ────────────────────────────────────────────────────────────

const RING = "bronze";
const RING_COST = RINGS[RING].cost;
const POOL_FOR_SALE = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin);
const LOCKED_POOL = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && (c.winsRequired ?? 0) > 0);

test("purchase: a body that isn't JSON, has no id, or names an unknown kind is a 400", async () => {
  await expectError(await call(purchase, "{not json"), 400);
  await expectError(await call(purchase, { kind: "cosmetic" }), 400);
  await expectError(await call(purchase, { kind: "cosmetic", id: 42 }), 400);
  await expectError(await call(purchase, { kind: "coins", id: "ring:bronze" }), 400);
  assert.equal(calls.length, 0, "nothing is read or written");
});

test("purchase: an unknown pool or cosmetic id is a 400 and touches no profile", async () => {
  await expectError(await call(purchase, { kind: "pool", id: "no-such-pool" }), 400);
  for (const id of ["ring:no-such-ring", "color:nope", "jersey:999999999", "hat:bronze", "ring"]) {
    await expectError(await call(purchase, { kind: "cosmetic", id }), 400);
  }
  assert.equal(calls.length, 0);
});

test("purchase: the server sets the price; a price or cost in the body is ignored", async () => {
  backend.on("GET profiles", [profile(1000)]);
  backend.on("PATCH profiles", (c) => [{ id: eq(c, "id") }]);
  const res = await call(purchase, { kind: "cosmetic", id: `ring:${RING}`, price: 1, cost: 1, userId: BOB });
  assert.equal(res.status, 200);
  const [write] = backend.calls("PATCH profiles");
  assert.deepEqual(write.body, { coins: 1000 - RING_COST, purchased_cosmetics: [`ring:${RING}`] });
  assert.equal(eq(write, "id"), ALICE, "the buyer is the token's user, not the body's userId");
  assert.equal(eq(write, "coins"), "1000", "the write is checked against the balance it read");
});

test("purchase: buying what you can't afford is a 402 and spends nothing", async () => {
  backend.on("GET profiles", [profile(RING_COST - 1)]);
  await expectError(await call(purchase, { kind: "cosmetic", id: `ring:${RING}`, price: 0 }), 402);
  assert.equal(backend.writes().length, 0);
});

test("purchase: buying something you already own charges nothing", async () => {
  backend.on("GET profiles", [profile(1000, { cosmetics: [`ring:${RING}`] })]);
  const res = await call(purchase, { kind: "cosmetic", id: `ring:${RING}` });
  assert.equal(res.status, 200);
  assert.equal(backend.writes().length, 0);
});

test("purchase: a pool still locked behind wins is a 403 and spends nothing", async () => {
  assert.ok(LOCKED_POOL, "some pool needs wins before it can be bought");
  backend.on("HEAD games", { count: 0 });
  backend.on("GET profiles", [profile(100000)]);
  await expectError(await call(purchase, { kind: "pool", id: LOCKED_POOL.poolId }), 403);
  assert.equal(backend.writes().length, 0);
});

test("purchase: a pool is charged its own price", async () => {
  assert.ok(POOL_FOR_SALE, "some pool is sold for coins alone");
  const cost = getPoolCost(POOL_FOR_SALE.poolId);
  backend.on("HEAD games", { count: 0 });
  backend.on("GET profiles", [profile(cost + 5)]);
  backend.on("PATCH profiles", [{ id: ALICE }]);
  assert.equal((await call(purchase, { kind: "pool", id: POOL_FOR_SALE.poolId, cost: 0 })).status, 200);
  assert.deepEqual(backend.calls("PATCH profiles")[0].body, { coins: 5, purchased_pools: [POOL_FOR_SALE.poolId] });
});

test("purchase: when the balance keeps changing underneath, it gives up with a 409", async () => {
  backend.on("GET profiles", [profile(1000)]);
  backend.on("PATCH profiles", []); // someone else spent first, every time
  await expectError(await call(purchase, { kind: "cosmetic", id: `ring:${RING}` }), 409);
  assert.equal(backend.calls("PATCH profiles").length, 3, "three tries, then stop");
});

// ── /api/match ───────────────────────────────────────────────────────────────

test("match: a missing or unknown op is a 400", async () => {
  await expectError(await call(match, {}), 400);
  await expectError(await call(match, "nope"), 400);
  await expectError(await call(match, { op: 7 }), 400);
  await expectError(await call(match, { op: "steal", id: MATCH_ID }), 400);
  assert.equal(calls.length, 0);
});

test("match: a match id that isn't a short string is a 400 before any lookup", async () => {
  await expectError(await call(match, { op: "bid", id: "x".repeat(65), passed: true }), 400);
  await expectError(await call(match, { op: "resign", id: { not: "a string" } }), 400);
  assert.equal(calls.length, 0);
});

test("match: creating a game in an unknown pool is a 400", async () => {
  await expectError(await call(match, { op: "create", category: "no-such-pool" }), 400);
  assert.equal(calls.length, 0);
});

test("match: a bid must be a whole number from $0 to your budget", async () => {
  const row = matchRow();
  const budget = row.state!.userBudget;
  for (const amount of [-1, 1.5, budget + 1, "ten", "1e9", { n: 5 }, null, true, [], "5"]) {
    storeMatch(row);
    await expectError(await call(match, { op: "bid", id: MATCH_ID, passed: false, amount }), 400);
  }
  assert.equal(backend.writes().length, 0, "no bid is stored");
});

test("match: the bidder is the token's user; a userId in the body is ignored", async () => {
  storeMatch(matchRow());
  // Carol isn't in the match; naming the host in the body doesn't make her the host.
  const msg = await expectError(
    await call(match, { op: "bid", id: MATCH_ID, passed: false, amount: 5, userId: ALICE }, "token-carol"),
    400,
  );
  assert.match(msg, /not in this match/);
  assert.equal(backend.writes().length, 0);
});

test("match: a match that doesn't exist is a 404", async () => {
  backend.on("GET matches", []);
  await expectError(await call(match, { op: "resign", id: MATCH_ID }), 404);
});

test("match: resigning when someone else wrote first is a 409, and no rating changes", async () => {
  storeMatch(matchRow());
  backend.on("PATCH matches", []); // the version moved on
  await expectError(await call(match, { op: "resign", id: MATCH_ID }), 409);
  const [write] = backend.calls("PATCH matches");
  assert.equal(eq(write, "version"), "7", "the write is checked against the version read");
  assert.equal((write.body as { version: number }).version, 8);
  assert.equal(backend.writes().length, 1, "nothing is written after the lost race");
});

test("match: declining a challenge that changed meanwhile is a 409 and tells nobody", async () => {
  storeMatch(matchRow({ status: "waiting", guest_id: null, state: null, invitee_id: ALICE } as Partial<MatchRow>));
  backend.on("PATCH matches", []);
  await expectError(await call(match, { op: "decline", id: MATCH_ID }), 409);
  assert.equal(backend.writes().length, 1);
});

test("match: joining keeps losing the version race → 409 after a few tries, and no notification", async () => {
  storeMatch(matchRow({ status: "waiting", host_id: BOB, guest_id: null, guest_name: null, state: null }));
  backend.on("GET profiles", [{ display_name: "Alice" }]);
  backend.on("PATCH matches", []);
  await expectError(await call(match, { op: "join", id: MATCH_ID }), 409);
  const writes = backend.calls("PATCH matches");
  assert.ok(writes.length > 1, "it retries");
  assert.ok(writes.every((w) => eq(w, "version") === "7"));
  assert.equal(backend.writes().length, writes.length, "only the failed version-checked writes");
});

// ── /api/group ───────────────────────────────────────────────────────────────

test("group: a missing or unknown op is a 400", async () => {
  await expectError(await call(group, {}), 400);
  await expectError(await call(group, "[]"), 400);
  await expectError(await call(group, { op: "steal", id: GROUP_ID }), 400);
  assert.equal(calls.length, 0);
});

test("group: creating in an unknown pool or with a bad size is a 400", async () => {
  await expectError(await call(group, { op: "create", category: "no-such-pool", size: 2 }), 400);
  for (const size of [0, 1, 99, 2.5, "four"]) {
    await expectError(await call(group, { op: "create", mode: "gauntlet", category: null, size }), 400);
  }
  assert.equal(calls.length, 0);
});

test("group: a group id that isn't a short string is a 400", async () => {
  await expectError(await call(group, { op: "bid", id: "x".repeat(65), passed: true }), 400);
  assert.equal(calls.length, 0);
});

test("group: a guest can't create or run games", async () => {
  backend.on("GET guest_tokens", [{ guest_id: "guest-abc" }]);
  const res = await call(group, { op: "start", id: GROUP_ID }, "none", {
    "x-guest-id": "guest-abc",
    "x-guest-token": "t",
  });
  await expectError(res, 403);
  assert.equal(backend.writes().length, 0);
});

test("group: a bid must be a whole number from $0 to your budget", async () => {
  const state = groupState(true);
  const budget = state.seats[0].budget;
  for (const amount of [-1, 1.5, budget + 1, "ten", "1e9", { n: 5 }, null, true, [], "5"]) {
    storeGroup(groupRow({ status: "active", format: "rounds", state }));
    await expectError(await call(group, { op: "bid", id: GROUP_ID, passed: false, amount }), 400);
  }
  assert.equal(backend.writes().length, 0, "no bid is stored");
});

test("group: the bidder is the token's user; a userId in the body is ignored", async () => {
  storeGroup(groupRow({ status: "active", format: "rounds", state: groupState(true) }));
  await expectError(
    await call(group, { op: "bid", id: GROUP_ID, passed: false, amount: 5, userId: ALICE }, "token-carol"),
    403,
  );
  assert.equal(backend.writes().length, 0);
});

test("group: a sealed list naming a player who isn't in the pool is a 400", async () => {
  const state = groupState(false);
  const list = state.pool.map((p) => ({ player_id: p.id, passed: true, amount: 0 }));
  list[0] = { player_id: 987654321, passed: false, amount: 1 };
  storeGroup(groupRow({ status: "active", state }));
  await expectError(await call(group, { op: "list", id: GROUP_ID, bids: list }), 400);
  storeGroup(groupRow({ status: "active", state }));
  await expectError(await call(group, { op: "list", id: GROUP_ID, bids: "everyone" }), 400);
  assert.equal(backend.writes().length, 0, "no list is stored");
});

test("group: only the host starts the draft", async () => {
  storeGroup(groupRow());
  await expectError(await call(group, { op: "start", id: GROUP_ID }, "token-bob"), 403);
  assert.equal(backend.writes().length, 0);
});

test("group: starting when someone else wrote first is a 409, and no lists are written", async () => {
  storeGroup(groupRow());
  backend.on("GET group_secrets", [{ seed: "seed-g" }]);
  backend.on("PATCH group_matches", []); // the version moved on
  await expectError(await call(group, { op: "start", id: GROUP_ID }), 409);
  const [write] = backend.calls("PATCH group_matches");
  assert.equal(eq(write, "version"), "3");
  assert.equal(backend.writes().length, 1);
});

test("group: a custom deadline that isn't 1 hour to a week is a 400, and nothing is created", async () => {
  for (const customDeadlineHours of ["abc", 1e20, -5, 0.5, 24 * 8, true, [24]]) {
    const res = await call(group, { op: "create", mode: "gauntlet", category: null, size: 2, customDeadlineHours });
    await expectError(res, 400);
  }
  assert.equal(backend.writes().length, 0);
});

test("group: cancelling when someone else wrote first is a 409, not a success", async () => {
  storeGroup(groupRow());
  backend.on("PATCH group_matches", []); // the version moved on
  await expectError(await call(group, { op: "cancel", id: GROUP_ID }), 409);
  assert.equal(backend.writes().length, 1);
});

// ── /api/franchise ───────────────────────────────────────────────────────────

test("franchise: an unknown action or a lotId that isn't a string is a 400", async () => {
  await expectError(await call(franchise, { action: "steal" }), 400);
  await expectError(await call(franchise, {}), 400);
  await expectError(await call(franchise, { action: "claim", lotId: 5 }), 400);
  assert.equal(calls.length, 0);
});

test("franchise: a claim whose roster write loses the version race is a 409 and gives the lot back", async () => {
  const now = new Date();
  const month = franchiseMonth(now);
  const player = franchisePlayers().find((p) => p.rating >= 80)!;
  const lot = {
    id: "lot-1",
    month,
    slot: 0,
    tier: "star",
    player_id: player.id,
    start_price: 1,
    listed_at: now.toISOString(),
    claimed_by: null,
    dropped_at: null,
  };
  backend.on("POST franchise_checkins", []);
  backend.on("GET franchise_teams", [
    { month, user_id: ALICE, joined_day: dayOfMonth(now), roster: [], spent: 0, version: 4 },
  ]);
  backend.on("GET franchise_lots", [lot]);
  backend.on("HEAD franchise_checkins", { count: 1 });
  backend.on("PATCH franchise_lots", (c) => (c.query.has("claimed_by") ? [{ id: lot.id }] : []));
  backend.on("PATCH franchise_teams", []); // another claim of Alice's landed first
  await expectError(await call(franchise, { action: "claim", lotId: lot.id }), 409);

  const [teamWrite] = backend.calls("PATCH franchise_teams");
  assert.equal(eq(teamWrite, "version"), "4");
  const lotWrites = backend.calls("PATCH franchise_lots");
  assert.equal(lotWrites.length, 2, "claimed, then given back");
  assert.deepEqual(lotWrites[1].body, { claimed_by: null, claimed_at: null, price_paid: null });
  assert.equal(backend.calls("POST franchise_lots").length, 0, "the board isn't refilled");
});

test("franchise: a claim keeps what the team paid for players it already had, including ones signed before seasons were stored", async () => {
  const now = new Date();
  const month = franchiseMonth(now);
  const [old, signed] = franchisePlayers().filter((p) => p.rating >= 85);
  const player = franchisePlayers().find((p) => p.rating >= 80 && p.id !== old.id && p.id !== signed.id)!;
  const lot = {
    id: "lot-2",
    month,
    slot: 0,
    tier: "star",
    player_id: player.id,
    season: player.season ?? null,
    start_price: 3,
    listed_at: now.toISOString(),
    claimed_by: null,
    dropped_at: null,
  };
  const roster = [
    { player_id: old.id, paid: 46, at: "2026-12-01T00:00:00.000Z" }, // no season: signed before seasons were stored
    { player_id: signed.id, season: signed.season, paid: 9, at: "2026-12-01T01:00:00.000Z" },
  ];
  backend.on("POST franchise_checkins", []);
  backend.on("GET franchise_teams", [{ month, user_id: ALICE, joined_day: 1, roster, spent: 55, version: 2 }]);
  backend.on("GET franchise_lots", [lot]);
  backend.on("HEAD franchise_checkins", { count: 5 });
  backend.on("PATCH franchise_lots", (c) => (c.query.has("claimed_by") ? [{ id: lot.id }] : []));
  backend.on("PATCH franchise_teams", [{ version: 3 }]);
  backend.on("POST franchise_lots", []);
  // claimLot itself: the route then loads the whole league view, which isn't what this checks.
  const claimed = await claimLot(getAdminClient()!, ALICE, lot.id, now);
  assert.equal(claimed.price, 3);

  const written = (backend.calls("PATCH franchise_teams")[0].body as { roster: { player_id: number; paid: number }[] })
    .roster;
  const paid = new Map(written.map((l) => [l.player_id, l.paid]));
  assert.equal(paid.get(old.id), 46, "the older signing keeps his price");
  assert.equal(paid.get(signed.id), 9);
  assert.equal(paid.get(player.id), 3, "only the new player costs today's price");
});

// ── /api/notifications ───────────────────────────────────────────────────────

test("notifications: a missing or unknown op is a 400", async () => {
  await expectError(await call(notifications, "nope"), 400);
  await expectError(await call(notifications, {}), 400);
  await expectError(await call(notifications, { op: "send_to_everyone" }), 400);
  assert.equal(calls.length, 0);
});

test("notifications: a list limit that isn't a whole number from 1 up is a 400", async () => {
  for (const limit of ["abc", -1, 0, 2.5, null, "10"]) {
    await expectError(await call(notifications, { op: "list", limit }), 400);
  }
  assert.equal(calls.length, 0);
});

test("notifications: an invite can only link to a match or group page on this site", async () => {
  for (const path of [
    "https://evil.example/match/" + MATCH_ID,
    "//evil.example/match/" + MATCH_ID,
    "/match/not-a-uuid",
    "/profile/" + MATCH_ID,
    "/match/" + MATCH_ID + "/../../admin",
    42,
  ]) {
    await expectError(await call(notifications, { op: "invite", targetId: BOB, path }), 400);
  }
  await expectError(
    await call(notifications, { op: "invite", targetId: { id: BOB }, path: `/match/${MATCH_ID}` }),
    400,
  );
  assert.equal(calls.length, 0);
});

test("notifications: you can't invite yourself, or invite to a match you're not in", async () => {
  await expectError(await call(notifications, { op: "invite", targetId: ALICE, path: `/match/${MATCH_ID}` }), 400);
  backend.on("GET matches", [{ host_id: BOB, guest_id: CAROL }]);
  await expectError(await call(notifications, { op: "invite", targetId: BOB, path: `/match/${MATCH_ID}` }), 403);
  assert.equal(backend.writes().length, 0, "no notification is written");
});

// ── /api/games/rewards ───────────────────────────────────────────────────────

test("rewards: a missing game id or an unknown flow is a 400", async () => {
  await expectError(await call(rewards, "nope"), 400);
  await expectError(await call(rewards, { flow: "cpu" }), 400);
  await expectError(await call(rewards, { gameId: 5, flow: "cpu" }), 400);
  await expectError(await call(rewards, { gameId: "g1", flow: "pvp" }), 400);
  assert.equal(calls.length, 0);
});

test("rewards: someone else's game is a 404 and pays nothing", async () => {
  backend.on("GET games", [{ id: "g1", user_id: BOB, user_won: true, played_at: new Date().toISOString() }]);
  await expectError(await call(rewards, { gameId: "g1", flow: "cpu", userId: BOB }), 404);
  assert.equal(backend.writes().length, 0);
});

test("rewards: an old game is a 409 and pays nothing", async () => {
  const old = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
  backend.on("GET games", [{ id: "g1", user_id: ALICE, user_won: true, played_at: old }]);
  await expectError(await call(rewards, { gameId: "g1", flow: "cpu" }), 409);
  assert.equal(backend.writes().length, 0);
});

// ── /api/account/referral ────────────────────────────────────────────────────

/** Alice's account (created `daysAgo`), and Bob, whose username is "bob". */
function referralProfiles(daysAgo: number) {
  backend.on("GET profiles", (c) => {
    if (eq(c, "id") === ALICE) return [{ created_at: new Date(Date.now() - daysAgo * 24 * 3600_000).toISOString() }];
    if (eq(c, "username") === "bob" || eq(c, "id") === BOB) return [{ id: BOB }];
    if (eq(c, "username") === "alice") return [{ id: ALICE }];
    return [];
  });
}

test("referral: a new account records who invited it", async () => {
  referralProfiles(1);
  backend.on("POST referrals", { rows: [], status: 201 });
  const res = await call(referral, { code: "bob" });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "recorded" });
  assert.deepEqual(backend.calls("POST referrals")[0].body, { user_id: ALICE, referrer_id: BOB });
});

test("referral: a second invite link doesn't replace the first", async () => {
  referralProfiles(1);
  backend.on("POST referrals", { status: 409, error: { code: "23505", message: "duplicate key" } });
  const res = await call(referral, { code: "bob" });
  assert.deepEqual(await res.json(), { status: "already" });
});

test("referral: an account older than a week, your own link, or an unknown name records nothing", async () => {
  referralProfiles(30);
  await expectError(await call(referral, { code: "bob" }), 409);
  referralProfiles(1);
  await expectError(await call(referral, { code: "alice" }), 400);
  await expectError(await call(referral, { code: "nobody" }), 404);
  assert.equal(backend.calls("POST referrals").length, 0);
});

test("referral: a missing or oversized code is a 400 before any lookup", async () => {
  await expectError(await call(referral, {}), 400);
  await expectError(await call(referral, { code: 7 }), 400);
  await expectError(await call(referral, { code: "x".repeat(65) }), 400);
  assert.equal(calls.length, 0);
});

// ── /api/perfect-team/attempt ────────────────────────────────────────────────

const PUZZLE = poolPuzzleId("all-stars", 3);
const puzzleRef = () => parsePuzzleId(PUZZLE, viablePools(), "2026-12-03")!;

/** Alice has no puzzle rating yet and the puzzle has never been played; the attempt is her first. */
function freshPuzzle(firstTry = true) {
  backend.on("GET ratings", []);
  backend.on("GET puzzle_ratings", []);
  backend.on("POST puzzle_ratings", { rows: [], status: 201 });
  backend.on("POST rpc/record_puzzle_attempt", { rows: firstTry as unknown as unknown[] });
}

test("puzzle attempt: the server scores the five, and the first try is rated against the puzzle's start rating", async () => {
  freshPuzzle();
  const priced = puzzlePlayers(puzzleRef());
  const best = bestTeam(priced, "all-stars");
  const res = await call(puzzleAttempt, { puzzleId: PUZZLE, picks: best.picks.map((p) => p.player.id) });
  assert.equal(res.status, 200);
  const out = (await res.json()) as Record<string, number | boolean>;
  assert.equal(out.rated, true);
  assert.equal(out.result, 1, "the best team is a win");
  assert.equal(out.score, best.score);
  const start = puzzleStartRating(priced, "all-stars", PUZZLE);
  assert.equal(out.puzzleRating, start);
  assert.ok((out.change as number) > 0);
  assert.equal(out.rating, 1000 + (out.change as number));
  const rpc = backend.calls("POST rpc/record_puzzle_attempt")[0].body as Record<string, unknown>;
  assert.equal(rpc.p_user, ALICE, "the caller comes from the token");
  assert.equal(rpc.p_puzzle, PUZZLE);
  assert.equal(rpc.p_puzzle_start, start);
  assert.ok((rpc.p_puzzle_change as number) < 0, "a solved puzzle's rating goes down");
});

test("puzzle attempt: a second try at a puzzle is scored but not rated", async () => {
  freshPuzzle(false);
  const priced = puzzlePlayers(puzzleRef());
  const cheap = [...priced].sort((a, b) => a.price - b.price).slice(0, 5);
  const res = await call(puzzleAttempt, { puzzleId: PUZZLE, picks: cheap.map((p) => p.player.id) });
  const out = (await res.json()) as Record<string, number | boolean>;
  assert.equal(out.rated, false);
  assert.equal(out.change, 0);
  assert.equal(out.rating, 1000);
});

test("puzzle attempt: players from outside the puzzle, repeats, or a team over budget are refused before anything is written", async () => {
  const priced = puzzlePlayers(puzzleRef());
  const byPrice = [...priced].sort((a, b) => b.price - a.price);
  const dear = byPrice.slice(0, 5);
  assert.ok(dear.reduce((s, p) => s + p.price, 0) > PERFECT_BUDGET);
  const ids = priced.slice(0, 5).map((p) => p.player.id);
  for (const picks of [
    dear.map((p) => p.player.id),
    [ids[0], ids[0], ids[1], ids[2], ids[3]],
    [ids[0], ids[1], ids[2], ids[3], 999999],
  ])
    await expectError(await call(puzzleAttempt, { puzzleId: PUZZLE, picks }), 400);
  assert.equal(calls.length, 0);
});

test("puzzle attempt: a puzzle id that isn't one, or a malformed team, is a 400", async () => {
  const ids = puzzlePlayers(puzzleRef())
    .slice(0, 5)
    .map((p) => p.player.id);
  await expectError(await call(puzzleAttempt, { puzzleId: "all-stars~999", picks: ids }), 400);
  await expectError(await call(puzzleAttempt, { puzzleId: "d~2999-01-01", picks: ids }), 400);
  await expectError(await call(puzzleAttempt, { puzzleId: PUZZLE, picks: ids.slice(0, 4) }), 400);
  await expectError(await call(puzzleAttempt, { puzzleId: PUZZLE, picks: ["a", "b", "c", "d", "e"] }), 400);
  assert.equal(calls.length, 0);
});

// ── /api/higher-lower ────────────────────────────────────────────────────────

/** Today's run: right guesses `streak` times, then a miss. */
function todaysRun(streak: number): { seed: string; guesses: Guess[] } {
  const seed = dailyRunSeed(currentDay());
  const run = higherLowerRun(seed);
  const right = (i: number): Guess => (run[i + 1].rating > run[i].rating ? "higher" : "lower");
  const guesses = Array.from({ length: streak }, (_, i) => right(i));
  guesses.push(right(streak) === "higher" ? "lower" : "higher");
  return { seed, guesses };
}

test("higher-lower: the server replays the guesses and records the streak for the caller", async () => {
  backend.on("POST higher_lower_runs", { rows: [], status: 201 });
  backend.on("GET higher_lower_runs", [{ streak: 4 }]);
  const res = await call(higherLower, todaysRun(6));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { streak: 6, counted: true, best: 6 });
  const row = backend.calls("POST higher_lower_runs")[0].body as Record<string, unknown>;
  assert.equal(row.user_id, ALICE);
  assert.equal(row.streak, 6);
  assert.equal(row.daily, true);
});

test("higher-lower: a second try at today's run is scored but not counted", async () => {
  backend.on("POST higher_lower_runs", { status: 409, error: { code: "23505", message: "duplicate key" } });
  backend.on("GET higher_lower_runs", [{ streak: 9 }]);
  const out = (await (await call(higherLower, todaysRun(2))).json()) as Record<string, unknown>;
  assert.deepEqual(out, { streak: 2, counted: false, best: 9 });
});

test("higher-lower: another day's run, an unfinished run or a made-up seed is refused before any write", async () => {
  const { guesses } = todaysRun(3);
  await expectError(await call(higherLower, { seed: dailyRunSeed("2020-01-01"), guesses }), 400);
  await expectError(await call(higherLower, { seed: todaysRun(3).seed, guesses: guesses.slice(0, 3) }), 400);
  await expectError(await call(higherLower, { seed: "hl-nope", guesses }), 400);
  await expectError(await call(higherLower, { seed: todaysRun(3).seed, guesses: ["up"] }), 400);
  await expectError(await call(higherLower, { seed: todaysRun(3).seed, guesses: [] }), 400);
  assert.equal(calls.length, 0);
});
