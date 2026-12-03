/**
 * Action: a player leaves a head-to-head match before anyone has been drafted
 * (POST /api/match, { op: "leave", id }). The match is cancelled with no
 * rating change, and the opponent is told. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bumpMatch,
  matchRequest,
  nameProfile,
  noSuchMatch,
  notificationsOf,
  opponentNamed,
  ratingsOf,
  seedFor,
  setMatch,
  storedMatch,
  versionCheckedWrite,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";
import { afterBidPatch } from "@/domain/pvp/pvpEngine";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const leave = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "leave", ...body }, player));

const status = (m: MatchRow) => ({ status: m.status, winner_id: m.winner_id, version: m.version });

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "leave" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a host who leaves before the first pick cancels the match, no rating moves, and the guest is told", async () => {
    const host = await newSignedInPlayer();
    await nameProfile(host.id, "Leaver");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const res = await leave({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "cancelled", winner_id: null, version: 2 });
    assert.deepEqual([await ratingsOf(host.id), await ratingsOf(guest)], [[], []]);
    assert.deepEqual(await notificationsOf(guest), [
      { type: "match_complete", title: "Leaver left your match", link: "/" },
    ]);
  });

  test("a guest who leaves cancels the match and the host is told", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    await nameProfile(guest.id, "Quitter");
    const match = await activeMatch(host, guest.id);
    assert.equal((await leave({ id: match.id }, guest)).status, 200);
    assert.equal((await storedMatch(match.id)).status, "cancelled");
    assert.deepEqual(await notificationsOf(host), [
      { type: "match_complete", title: "Quitter left your match", link: "/" },
    ]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("once a player has been drafted, leaving is refused (400): the match goes on", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const picked = afterBidPatch({ ...match, seed: seedFor(match.id) }, { passed: false, amount: 1 }, { passed: true });
    await setMatch(match.id, { state: picked.state, turn: 1 });
    assert.deepEqual(await errorOf(await leave({ id: match.id }, host)), {
      status: 400,
      error: "The draft has already started. Use resign instead.",
    });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
    assert.deepEqual(await notificationsOf(guest), []);
  });

  test("someone outside the match can't leave it (403): it goes on", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await activeMatch(host, guest);
    assert.deepEqual(await errorOf(await leave({ id: match.id }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
  });

  test("a match nobody has joined can't be left (400): it stays waiting", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    assert.deepEqual(await errorOf(await leave({ id: match.id }, host)), {
      status: 400,
      error: "This match isn't active.",
    });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "waiting", winner_id: null, version: 0 });
  });

  test("a match that's over can't be left (400) and its result stands", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { status: "forfeit", winner_id: guest });
    assert.equal((await errorOf(await leave({ id: match.id }, host))).status, 400);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "forfeit", winner_id: guest, version: 1 });
  });

  test("when the opponent moves first, the leave is refused (409): the match goes on and nobody is told", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { guest_bid_in: true }),
      () => leave({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Refresh and try again." });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 2 });
    assert.deepEqual(await notificationsOf(guest), []);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await leave({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't leave (401): the match goes on", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest);
    assert.equal((await errorOf(await leave({ id: match.id }, null))).status, 401);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the player's match goes on", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await leave(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", winner_id: null, version: 1 });
  });
});
