/**
 * Action: a player resigns a head-to-head match in progress (POST /api/match,
 * { op: "resign", id }). It counts as a loss: the opponent wins and both
 * ratings for the match's mode move. Runs against the local Supabase stack:
 * real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { ELO_START, type MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bumpMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  ratingsOf,
  storedMatch,
  versionCheckedWrite,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const resign = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "resign", ...body }, player));

/** The parts of a match a resignation changes. */
const result = (m: MatchRow) => ({ status: m.status, winner_id: m.winner_id, version: m.version });

/** Ending state: a player's one rating row for `mode`, and their rows for any other mode. */
async function ratingIn(userId: string, mode: string) {
  const rows = await ratingsOf(userId);
  return { row: rows.find((r) => r.format === mode), others: rows.filter((r) => r.format !== mode) };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "resign" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a host who resigns loses: the guest wins and both ratings move, by the amounts recorded on the match", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const res = await resign({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const after = await storedMatch(match.id);
    assert.deepEqual(result(after), { status: "forfeit", winner_id: guest, version: 2 });
    const hostRating = (await ratingIn(host.id, "standard")).row!;
    const guestRating = (await ratingIn(guest, "standard")).row!;
    assert.deepEqual([hostRating.wins, hostRating.losses, guestRating.wins, guestRating.losses], [0, 1, 1, 0]);
    assert.ok(hostRating.rating < ELO_START && guestRating.rating > ELO_START, "the loser drops, the winner rises");
    assert.deepEqual(
      [after.host_rating_change, after.guest_rating_change, after.host_rating_after, after.guest_rating_after],
      [hostRating.rating - ELO_START, guestRating.rating - ELO_START, hostRating.rating, guestRating.rating],
    );
  });

  test("a guest who resigns loses to the host, and only the match's own mode's ratings move", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { mode: "blacktop" });
    assert.equal((await resign({ id: match.id }, guest)).status, 200);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "forfeit", winner_id: host, version: 2 });
    const hostRating = await ratingIn(host, "blacktop");
    const guestRating = await ratingIn(guest.id, "blacktop");
    assert.deepEqual([hostRating.row?.wins, guestRating.row?.losses], [1, 1]);
    assert.deepEqual([hostRating.others, guestRating.others], [[], []], "no Standard rating appears");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("someone outside the match can't resign it (403): it goes on and no rating moves", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await activeMatch(host, guest);
    assert.deepEqual(await errorOf(await resign({ id: match.id }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(result(await storedMatch(match.id)), result(match));
    assert.deepEqual([await ratingsOf(host), await ratingsOf(guest)], [[], []]);
  });

  test("a match nobody has joined can't be resigned (400): it stays waiting", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    assert.deepEqual(await errorOf(await resign({ id: match.id }, host)), {
      status: 400,
      error: "This match isn't in progress.",
    });
    assert.deepEqual(result(await storedMatch(match.id)), { status: "waiting", winner_id: null, version: 0 });
  });

  test("a match that's already over can't be resigned (400) and its result stands", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { status: "forfeit", winner_id: host.id });
    assert.equal((await errorOf(await resign({ id: match.id }, host))).status, 400);
    assert.deepEqual(result(await storedMatch(match.id)), { status: "forfeit", winner_id: host.id, version: 1 });
    assert.deepEqual(await ratingsOf(host.id), []);
  });

  test("when the opponent resigns first, the late resignation is refused (409): their resignation stands and no rating moves", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const { result: res, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { status: "forfeit", winner_id: host.id }),
      () => resign({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(res), { status: 409, error: "The match changed. Refresh and try again." });
    assert.deepEqual(result(await storedMatch(match.id)), { status: "forfeit", winner_id: host.id, version: 2 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await resign({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't resign (401) and the match goes on", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest);
    assert.equal((await errorOf(await resign({ id: match.id }, null))).status, 401);
    assert.deepEqual(result(await storedMatch(match.id)), result(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a match id that isn't a short string is refused (400) and the player's match goes on", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    for (const id of [{ not: "a string" }, "x".repeat(65), [match.id], undefined]) {
      assert.deepEqual(
        await errorOf(await resign({ id }, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(id),
      );
    }
    assert.deepEqual(result(await storedMatch(match.id)), result(match));
  });
});
