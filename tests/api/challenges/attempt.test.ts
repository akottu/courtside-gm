/**
 * Action: taking a "beat my lineup" challenge (POST /api/challenges/[id]/attempts, { draft, name? }), signed in or
 * as a guest: the try goes on the challenge's board. Runs against the local Supabase stack.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CHALLENGE_MAX_ATTEMPTS } from "@/domain/pvp/lineupChallenge";
import { errorOf, newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { attemptsOf, challengePost, newGuest, realDraft, type Caller } from "../../helpers/challengeApi";

const { admin } = useLocalStack();
let MAKE: (request: Request) => Promise<Response>;
let TAKE: (request: Request, ctx: { params: { id: string } }) => Promise<Response>;
before(async () => {
  ({ POST: MAKE } = await import("@/app/api/challenges/route"));
  ({ POST: TAKE } = await import("@/app/api/challenges/[id]/attempts/route"));
});

/** Starting state: a challenge made by `maker` (a guest unless given). Returns its id. */
async function challengeBy(maker: Caller = newGuest()): Promise<string> {
  const res = await MAKE(challengePost("/api/challenges", { draft: realDraft() }, maker));
  assert.equal(res.status, 200);
  return ((await res.json()) as { id: string }).id;
}

const take = (id: string, body: unknown, caller: Caller) =>
  TAKE(challengePost(`/api/challenges/${id}/attempts`, body, caller), { params: { id } });

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signed-in player takes a challenge: their try is on its board, as them", async () => {
  const id = await challengeBy();
  const taker = await newSignedInPlayer("Taker GM");
  assert.equal((await take(id, { draft: realDraft(false) }, taker)).status, 200);
  const [attempt] = await attemptsOf(id);
  assert.equal(attempt.user_id, taker.id);
  const { data } = await admin.from("profiles").select("display_name").eq("id", taker.id).single();
  assert.equal(attempt.name, data!.display_name, "under their profile's name");
  assert.deepEqual(attempt.series, realDraft(false).series);
});

test("many people take one link: two guests and a player are all on the board", async () => {
  const id = await challengeBy();
  for (const caller of [newGuest(), newGuest(), await newSignedInPlayer()])
    assert.equal((await take(id, { draft: realDraft(), name: "Friend" }, caller)).status, 200);
  assert.equal((await attemptsOf(id)).length, 3);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a signed-in player's second try is refused (409): their first is the one that counts", async () => {
  const id = await challengeBy();
  const taker = await newSignedInPlayer();
  assert.equal((await take(id, { draft: realDraft(false) }, taker)).status, 200);
  assert.deepEqual(await errorOf(await take(id, { draft: realDraft(true) }, taker)), {
    status: 409,
    error: "You've already taken this challenge.",
  });
  const tries = await attemptsOf(id);
  assert.equal(tries.length, 1);
  assert.equal((tries[0].series as { winner: string }).winner, "cpu", "the first try stands");
});

test("the maker can't take their own challenge (403)", async () => {
  const maker = await newSignedInPlayer();
  const id = await challengeBy(maker);
  assert.equal((await errorOf(await take(id, { draft: realDraft() }, maker))).status, 403);
  assert.equal((await attemptsOf(id)).length, 0);
});

test("a challenge whose board is full refuses more tries (409)", async () => {
  const id = await challengeBy();
  const full = Array.from({ length: CHALLENGE_MAX_ATTEMPTS }, () => ({
    challenge_id: id,
    name: "Filler",
    roster: [],
    series: { winner: "cpu", userWins: 0, cpuWins: 4 },
    team_rating: 1,
  }));
  const { error } = await admin.from("challenge_attempts").insert(full);
  assert.equal(error, null);
  assert.equal((await errorOf(await take(id, { draft: realDraft() }, newGuest()))).status, 409);
  assert.equal((await attemptsOf(id)).length, CHALLENGE_MAX_ATTEMPTS);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a roster with a player this challenge didn't deal is refused (400)", async () => {
  const id = await challengeBy();
  const draft = realDraft();
  // A real player from the pool, but not one of the ten this challenge dealt.
  const other = {
    ...draft,
    pool: [...draft.pool.slice(1), 1],
    roster: [{ playerId: 1, paid: 1 }, ...draft.roster.slice(1)],
  };
  const res = await errorOf(await take(id, { draft: other }, newGuest()));
  assert.equal(res.status, 400);
  assert.equal((await attemptsOf(id)).length, 0);
});

test("an unknown or malformed challenge id is refused (404)", async () => {
  for (const id of [randomUUID(), "not-a-uuid"])
    assert.equal((await errorOf(await take(id, { draft: realDraft() }, newGuest()))).status, 404, id);
});
