/**
 * Action: a player whose opponent has sat on their move past the clock calls
 * the match off (POST /api/match, { op: "calloff", id }). The match is
 * cancelled and no rating moves for anyone. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { ASYNC_MOVE_MS, type MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  agoIso,
  bumpMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  ratingsOf,
  storedMatch,
  versionCheckedWrite,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const callOff = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "calloff", ...body }, player));

const status = (m: MatchRow) => ({ status: m.status, winner_id: m.winner_id, version: m.version });
const NOT_YET = {
  status: 400,
  error: "You can call it off once your opponent has sat on their move past the clock.",
};
const MINUTE = 60_000;
const inMinutes = (n: number) => new Date(Date.now() + n * MINUTE).toISOString();

/** Starting state: a signed-in host who has bid this round, waiting on the guest. */
async function hostWaitingOnGuest(over: Partial<MatchRow>) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const match = await activeMatch(host.id, guest, { host_bid_in: true, ...over });
  return { host, guest, match };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "calloff" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("once the guest's clock has run out, the host calls it off: cancelled, and no rating moves", async () => {
    const { host, guest, match } = await hostWaitingOnGuest({ round_deadline: agoIso(MINUTE) });
    const res = await callOff({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "cancelled", winner_id: null, version: 2 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
  });

  test("an opponent who has already missed a clock can be called off before this one runs out", async () => {
    const { host, match } = await hostWaitingOnGuest({ round_deadline: inMinutes(60), guest_misses: 1 });
    assert.equal((await callOff({ id: match.id }, host)).status, 200);
    assert.equal((await storedMatch(match.id)).status, "cancelled");
  });

  test("an opponent the CPU is playing for can be called off", async () => {
    const { host, match } = await hostWaitingOnGuest({ round_deadline: inMinutes(60), guest_cpu: true });
    assert.equal((await callOff({ id: match.id }, host)).status, 200);
    assert.equal((await storedMatch(match.id)).status, "cancelled");
  });

  test("a match from before move clocks can be called off after a day with no move", async () => {
    const { host, match } = await hostWaitingOnGuest({
      round_deadline: null,
      last_move_at: agoIso(ASYNC_MOVE_MS + MINUTE),
    });
    assert.equal((await callOff({ id: match.id }, host)).status, 200);
    assert.equal((await storedMatch(match.id)).status, "cancelled");
  });

  test("the guest can call off a host who went quiet", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { guest_bid_in: true, round_deadline: agoIso(MINUTE) });
    assert.equal((await callOff({ id: match.id }, guest)).status, 200);
    assert.equal((await storedMatch(match.id)).status, "cancelled");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("while the opponent's clock is still running, calling off is refused (400) and the match goes on", async () => {
    const { host, match } = await hostWaitingOnGuest({ round_deadline: inMinutes(1) });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, host)), NOT_YET);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
  });

  test("a match from before move clocks can't be called off a minute short of a day (400)", async () => {
    const { host, match } = await hostWaitingOnGuest({
      round_deadline: null,
      last_move_at: agoIso(ASYNC_MOVE_MS - MINUTE),
    });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, host)), NOT_YET);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("a live match isn't called off just because the shot clock ran out (400): that's a timeout", async () => {
    const { host, match } = await hostWaitingOnGuest({ format: "live", round_deadline: agoIso(MINUTE) });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, host)), NOT_YET);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("a player who owes their own move can't call it off (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    // Neither has bid: the host owes a move too.
    const match = await activeMatch(host.id, guest, { round_deadline: agoIso(MINUTE), guest_misses: 1 });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, host)), NOT_YET);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("someone outside the match can't call it off (400), though the host has gone quiet", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await activeMatch(host, guest, { guest_bid_in: true, round_deadline: agoIso(MINUTE) });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, outsider)), NOT_YET);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("a match that's already over can't be called off (400) and its result stands", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, {
      host_bid_in: true,
      round_deadline: agoIso(MINUTE),
      status: "forfeit",
      winner_id: guest,
    });
    assert.deepEqual(await errorOf(await callOff({ id: match.id }, host)), NOT_YET);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "forfeit", winner_id: guest, version: 1 });
  });

  test("when the quiet player moves just before the call-off lands, it's refused (409) and the match goes on", async () => {
    const { host, match } = await hostWaitingOnGuest({ round_deadline: agoIso(MINUTE) });
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { guest_bid_in: true }),
      () => callOff({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Refresh and try again." });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 2 });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await callOff({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't call it off (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest, { host_bid_in: true, round_deadline: agoIso(MINUTE) });
    assert.equal((await errorOf(await callOff({ id: match.id }, null))).status, 401);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the match goes on", async () => {
    const { host, match } = await hostWaitingOnGuest({ round_deadline: agoIso(MINUTE) });
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await callOff(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.equal((await storedMatch(match.id)).status, "active");
  });
});
