/**
 * Action: a player whose opponent has sat on their move for 72 hours claims the
 * win (POST /api/match, { op: "forfeit", id }). The match ends as a forfeit won
 * by the claimer, and both ratings for the match's mode move. Runs against the
 * local Supabase stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { ELO_START, FORFEIT_AFTER_MS, type MatchRow } from "@/domain/pvp/pvp";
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

const forfeit = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "forfeit", ...body }, player));

const result = (m: MatchRow) => ({ status: m.status, winner_id: m.winner_id, version: m.version });
const TOO_SOON = { status: 400, error: "You can claim a win only after 72 hours with no move from your opponent." };
const MINUTE = 60_000;

/**
 * Starting state: a signed-in host who has bid this round, and a guest who
 * hasn't moved for `idleMs` (the host's bid in, nothing since).
 */
async function hostWaitingOnGuest(idleMs: number, over: Partial<MatchRow> = {}) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const match = await activeMatch(host.id, guest, { host_bid_in: true, last_move_at: agoIso(idleMs), ...over });
  return { host, guest, match };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "forfeit" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("after 72 hours with no move from the guest, the host claims the win and both ratings move", async () => {
    const { host, guest, match } = await hostWaitingOnGuest(FORFEIT_AFTER_MS + MINUTE);
    const res = await forfeit({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const after = await storedMatch(match.id);
    assert.deepEqual(result(after), { status: "forfeit", winner_id: host.id, version: 2 });
    const [h] = await ratingsOf(host.id);
    const [g] = await ratingsOf(guest);
    assert.deepEqual([h.format, h.wins, h.losses, g.format, g.wins, g.losses], ["standard", 1, 0, "standard", 0, 1]);
    assert.ok(h.rating > ELO_START && g.rating < ELO_START, "the claimer rises, the absent player drops");
    assert.deepEqual(
      [after.host_rating_change, after.guest_rating_change],
      [h.rating - ELO_START, g.rating - ELO_START],
    );
  });

  test("the guest can claim against a host who went quiet, in the match's own mode", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, {
      mode: "blacktop",
      guest_bid_in: true,
      last_move_at: agoIso(FORFEIT_AFTER_MS + MINUTE),
    });
    assert.equal((await forfeit({ id: match.id }, guest)).status, 200);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "forfeit", winner_id: guest.id, version: 2 });
    assert.deepEqual(
      (await ratingsOf(guest.id)).map((r) => [r.format, r.wins]),
      [["blacktop", 1]],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a minute short of 72 hours, the claim is refused (400): the match goes on and no rating moves", async () => {
    const { host, guest, match } = await hostWaitingOnGuest(FORFEIT_AFTER_MS - MINUTE);
    assert.deepEqual(await errorOf(await forfeit({ id: match.id }, host)), TOO_SOON);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
  });

  test("when neither has moved for 72 hours, the first player back claims the win", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    // Neither has bid: both owe a move.
    const match = await activeMatch(host.id, guest, { last_move_at: agoIso(FORFEIT_AFTER_MS + MINUTE) });
    const res = await forfeit({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "forfeit", winner_id: host.id, version: 2 });
  });

  test("when neither has moved, nobody can claim before 72 hours (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { last_move_at: agoIso(FORFEIT_AFTER_MS - MINUTE) });
    assert.deepEqual(await errorOf(await forfeit({ id: match.id }, host)), TOO_SOON);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("the player who went quiet can't claim against the one waiting on them (400)", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { host_bid_in: true, last_move_at: agoIso(FORFEIT_AFTER_MS * 2) });
    assert.deepEqual(await errorOf(await forfeit({ id: match.id }, guest)), TOO_SOON);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  test("someone outside the match can't claim it (400), though the host has gone quiet", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    // The guest has bid and the host has gone quiet: only the guest may claim.
    const match = await activeMatch(host, guest, { guest_bid_in: true, last_move_at: agoIso(FORFEIT_AFTER_MS * 2) });
    assert.deepEqual(await errorOf(await forfeit({ id: match.id }, outsider)), TOO_SOON);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
  });

  test("a match that's already over can't be claimed (400) and its result stands", async () => {
    const { host, guest, match } = await hostWaitingOnGuest(FORFEIT_AFTER_MS * 2, { status: "cancelled" });
    assert.deepEqual(await errorOf(await forfeit({ id: match.id }, host)), TOO_SOON);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "cancelled", winner_id: null, version: 1 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
  });

  test("when the quiet player moves just before the claim lands, it's refused (409) and no rating moves", async () => {
    const { host, guest, match } = await hostWaitingOnGuest(FORFEIT_AFTER_MS + MINUTE);
    const { result: res, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { guest_bid_in: true }),
      () => forfeit({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(res), { status: 409, error: "The match changed. Refresh and try again." });
    assert.deepEqual(result(await storedMatch(match.id)), { status: "active", winner_id: null, version: 2 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await forfeit({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't claim (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest, { host_bid_in: true, last_move_at: agoIso(FORFEIT_AFTER_MS * 2) });
    assert.equal((await errorOf(await forfeit({ id: match.id }, null))).status, 401);
    assert.equal((await storedMatch(match.id)).status, "active");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the match goes on", async () => {
    const { host, match } = await hostWaitingOnGuest(FORFEIT_AFTER_MS + MINUTE);
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await forfeit(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.equal((await storedMatch(match.id)).status, "active");
  });
});
