/**
 * Action: the player who won the last pick chooses its roster slot (POST
 * /api/match, { op: "place", id, slot }). The player goes in that slot and the
 * draft moves on to the next player up for bid. Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 *
 * New drafts place every pick in its best slot automatically, so the starting
 * state is a match stored mid-placement, as matches from before that were
 * (placingState in tests/helpers/matchApi.ts).
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import type { Side } from "@/domain/types";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bumpMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  placingState,
  setMatch,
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

const place = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "place", ...body }, player));

/** The slots the winner may choose between (neither is slot 0, so a slot that reads as 0 is never one). */
const OPTIONS = [2, 4];

/** Starting state: a match where `side` has won the first player and is choosing between OPTIONS. */
async function placing(hostId: string, guestId: string, side: Side, over: Partial<MatchRow> = {}) {
  const match = await activeMatch(hostId, guestId, over);
  const state = placingState(match.state!, side, OPTIONS);
  await setMatch(match.id, { state });
  return { ...match, state };
}

/** The parts of a match a placement changes. */
const board = (m: MatchRow) => ({
  phase: m.state?.phase,
  pendingSide: m.state?.pendingSide ?? null,
  hostRoster: m.state?.userRoster.map((e) => e?.player.id ?? null),
  version: m.version,
});

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "place" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host puts their pick in a slot they were offered, and the next player comes up for bid on a fresh clock", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await placing(host.id, guest, "user");
    const pick = match.state.pendingEntry!.player.id;
    const res = await place({ id: match.id, slot: 4 }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const after = await storedMatch(match.id);
    assert.deepEqual(board(after), {
      phase: "bidding",
      pendingSide: null,
      hostRoster: [null, null, null, null, pick],
      version: 2,
    });
    assert.ok(after.state!.currentPlayer && after.state!.currentPlayer.id !== pick, "the next player is up");
    assert.ok(new Date(after.round_deadline!).getTime() > Date.now(), "the next move has a clock");
  });

  test("the guest places their own pick on their own roster", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await placing(host, guest.id, "cpu");
    const pick = match.state.pendingEntry!.player.id;
    assert.equal((await place({ id: match.id, slot: 2 }, guest)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(
      after.state!.cpuRoster.map((e) => e?.player.id ?? null),
      [null, null, pick, null, null],
    );
  });

  test("placing puts a player the CPU was covering for back in control", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await placing(host.id, guest, "user", { host_cpu: true, host_misses: 2 });
    assert.equal((await place({ id: match.id, slot: 2 }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_cpu, after.host_misses], [false, 0]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("the opponent can't place a pick that isn't theirs (400): it's still waiting for its owner", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await placing(host, guest.id, "user");
    assert.deepEqual(await errorOf(await place({ id: match.id, slot: 2 }, guest)), {
      status: 400,
      error: "It's your opponent's pick to place.",
    });
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("with nothing waiting to be placed, placing is refused (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    assert.deepEqual(await errorOf(await place({ id: match.id, slot: 2 }, host)), {
      status: 400,
      error: "Nothing to place right now.",
    });
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("someone outside the match can't place for anyone (400)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await placing(host, guest, "user");
    assert.deepEqual(await errorOf(await place({ id: match.id, slot: 2 }, outsider)), {
      status: 400,
      error: "You're not in this match.",
    });
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("when the match keeps changing under every try, placing is refused (409) and the pick stays unplaced", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await placing(host.id, guest, "user");
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id),
      () => place({ id: match.id, slot: 2 }, host),
    );
    assert.equal(raced, 5, "one competing write before each of the five tries");
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Refresh and try again." });
    assert.deepEqual(board(await storedMatch(match.id)), { ...board(match), version: 6 });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await place({ id: noSuchMatch(), slot: 2 }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't place (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await placing(host, guest, "user");
    assert.equal((await errorOf(await place({ id: match.id, slot: 2 }, null))).status, 401);
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a slot that isn't one of the offered ones, or isn't a whole number, is refused (400) and nothing moves", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await placing(host.id, guest, "user");
    for (const slot of [1, 3, 5, 99, -2, 2.5, "left", null, undefined, {}, [], true]) {
      assert.deepEqual(
        await errorOf(await place({ id: match.id, slot }, host)),
        { status: 400, error: "That slot isn't an option." },
        JSON.stringify(slot),
      );
    }
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const body of [{ slot: 2 }, { id: 7, slot: 2 }, { id: "x".repeat(65), slot: 2 }]) {
      assert.deepEqual(
        await errorOf(await place(body, player)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
  });
});
