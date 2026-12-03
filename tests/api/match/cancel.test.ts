/**
 * Action: the host of a match nobody has joined calls it off (POST /api/match,
 * { op: "cancel", id }). The match is cancelled. Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bumpMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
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

const cancel = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "cancel", ...body }, player));

const seats = (m: MatchRow) => ({ status: m.status, guest_id: m.guest_id, version: m.version });
const REFUSED = { status: 400, error: "Only an unjoined match can be cancelled, by its host." };

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "cancel" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host cancels their unjoined match: it's stored as cancelled", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    const res = await cancel({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "cancelled", guest_id: null, version: 1 });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("someone who isn't the host can't cancel it (400): it stays open", async () => {
    const host = await opponentNamed("Host");
    const stranger = await newSignedInPlayer();
    const match = await waitingMatch(host);
    assert.deepEqual(await errorOf(await cancel({ id: match.id }, stranger)), REFUSED);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("a match someone has joined can't be cancelled, even by its host (400): it goes on", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    assert.deepEqual(await errorOf(await cancel({ id: match.id }, host)), REFUSED);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "active", guest_id: guest, version: 1 });
  });

  test("when someone joins just before the cancel lands, it's refused (409) and the match goes on", async () => {
    const host = await newSignedInPlayer();
    const joiner = await opponentNamed("Joiner");
    const match = await waitingMatch(host.id);
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { status: "active", guest_id: joiner, guest_name: "Joiner" }),
      () => cancel({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), { status: 409, error: "Someone just joined." });
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "active", guest_id: joiner, version: 1 });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await cancel({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't cancel (401): the match stays open", async () => {
    const host = await opponentNamed("Host");
    const match = await waitingMatch(host);
    assert.equal((await errorOf(await cancel({ id: match.id }, null))).status, 401);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the host's match stays open", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    for (const body of [{}, { id: 7 }, { id: [match.id] }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await cancel(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });
});
