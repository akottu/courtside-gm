/**
 * Action: making a "beat my lineup" challenge from a finished draft (POST /api/challenges, { draft, name? }),
 * signed in or as a guest. Runs against the local Supabase stack: real sign-in, real database, the real route.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { CHALLENGE_GUEST_NAME } from "@/domain/pvp/lineupChallenge";
import { getPool } from "@/domain/players/pools";
import { DEFAULT_POOL } from "@/domain/types";
import { errorOf, newSignedInPlayer, uniqueTag, useLocalStack } from "../../helpers/localSupabase";
import { challengePost, challengeRow, newGuest, realDraft, type Caller } from "../../helpers/challengeApi";

const { admin } = useLocalStack();
// Imported after useLocalStack(): the route's admin client reads the local stack's settings on first use.
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/challenges/route"));
});

async function profileName(id: string): Promise<string> {
  const { data, error } = await admin.from("profiles").select("display_name").eq("id", id).single();
  if (error) throw new Error(error.message);
  return data.display_name as string;
}

const make = (body: unknown, caller: Caller) => POST(challengePost("/api/challenges", body, caller));

async function madeId(res: Response): Promise<string> {
  assert.equal(res.status, 200);
  const { id } = (await res.json()) as { id: string };
  return id;
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signed-in player makes a challenge: saved as theirs, under their profile's name, with the real players", async () => {
  const player = await newSignedInPlayer("Maker GM");
  const draft = realDraft();
  const row = await challengeRow(await madeId(await make({ draft, name: "Not Me" }, player)));
  assert.ok(row);
  assert.equal(row.creator_id, player.id);
  assert.equal(row.creator_name, await profileName(player.id), "the profile's name, not the one in the body");
  assert.deepEqual(row.pool, draft.pool);
  assert.deepEqual(row.creator_series, draft.series);
  const real = new Map(getPool(DEFAULT_POOL).map((p) => [p.id, p.rating]));
  for (const e of row.creator_roster as { player: { id: number; rating: number } }[])
    assert.equal(e.player.rating, real.get(e.player.id), "each player's rating is the game's own");
});

test("a guest makes a challenge: no creator account, the name they gave", async () => {
  const row = await challengeRow(await madeId(await make({ draft: realDraft(), name: "  Big  Jim " }, newGuest())));
  assert.equal(row!.creator_id, null);
  assert.equal(row!.creator_name, "Big Jim");
});

test("a guest who gives no name is the guest name on the board", async () => {
  const row = await challengeRow(await madeId(await make({ draft: realDraft(false) }, newGuest())));
  assert.equal(row!.creator_name, CHALLENGE_GUEST_NAME);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a roster rating sent by the browser is ignored: the saved strength comes from the player data", async () => {
  const draft = realDraft();
  const fake = { ...draft, roster: draft.roster, creator_team_rating: 999 };
  const row = await challengeRow(await madeId(await make({ draft: fake }, newGuest())));
  assert.ok(Number(row!.creator_team_rating) < 100, "a real team's strength, not the 999 sent");
});

test("a caller over the limit is refused (429) and nothing more is saved", async () => {
  const guest = newGuest();
  const name = uniqueTag();
  const statuses: number[] = [];
  for (let i = 0; i < 12; i++) statuses.push((await make({ draft: realDraft(), name }, guest)).status);
  assert.deepEqual(statuses, [...Array(10).fill(200), 429, 429], "ten a minute, then refused");
  const { count } = await admin
    .from("challenges")
    .select("id", { count: "exact", head: true })
    .eq("creator_name", name);
  assert.equal(count, 10, "the refused calls saved nothing");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("invalid drafts are refused (400) with the reason: a player who wasn't dealt, a made-up pool, a fake score", async () => {
  const draft = realDraft();
  for (const [bad, error] of [
    [{ ...draft, roster: [{ playerId: 999_999_999, paid: 1 }, ...draft.roster.slice(1)] }, /wasn't dealt/],
    [{ ...draft, category: "made-up-pool" }, /player pool/],
    [{ ...draft, series: { winner: "user", userWins: 3, cpuWins: 0 } }, /doesn't match its winner/],
  ] as const) {
    const res = await errorOf(await make({ draft: bad }, newGuest()));
    assert.equal(res.status, 400);
    assert.match(res.error, error);
  }
});

test("a body that isn't JSON is refused (400), and one too big to be a draft (413)", async () => {
  assert.equal((await errorOf(await make("not json", newGuest()))).status, 400);
  assert.equal((await errorOf(await make({ draft: realDraft(), pad: "x".repeat(9_000) }, newGuest()))).status, 413);
});

test("an expired or made-up token is refused (401), not treated as a guest", async () => {
  const res = await POST(
    new Request("http://localhost/api/challenges", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer not-a-token" },
      body: JSON.stringify({ draft: realDraft() }),
    }),
  );
  assert.equal((await errorOf(res)).status, 401);
});
