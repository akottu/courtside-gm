/**
 * Action: the player a challenge was sent to turns it down (POST /api/match,
 * { op: "decline", id }). The match is cancelled and the challenger is told.
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  bumpMatch,
  matchRequest,
  nameProfile,
  noSuchMatch,
  notificationsOf,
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

const decline = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "decline", ...body }, player));

const status = (m: MatchRow) => ({ status: m.status, guest_id: m.guest_id, version: m.version });

/** Starting state: a challenge from `host` (an opponent who never signs in) to a signed-in invitee. */
async function challenge() {
  const host = await opponentNamed("Challenger");
  const invitee = await newSignedInPlayer();
  const match = await waitingMatch(host, { invitee_id: invitee.id });
  return { host, invitee, match };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "decline" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("declining a challenge cancels it and tells the challenger who declined", async () => {
    const { host, invitee, match } = await challenge();
    await nameProfile(invitee.id, "Decliner");
    const res = await decline({ id: match.id }, invitee);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "cancelled", guest_id: null, version: 1 });
    assert.deepEqual(await notificationsOf(host), [
      { type: "match_complete", title: "Decliner declined your challenge", link: "/play/new?vs=friend" },
    ]);
  });

  test("declining a challenge that's no longer waiting changes nothing and tells nobody", async () => {
    const { host, invitee, match } = await challenge();
    await bumpMatch(match.id, { status: "cancelled" });
    assert.equal((await decline({ id: match.id }, invitee)).status, 200);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "cancelled", guest_id: null, version: 1 });
    assert.deepEqual(await notificationsOf(host), []);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("only the invitee can decline (403): the challenge stays open", async () => {
    const { host, match } = await challenge();
    const stranger = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await decline({ id: match.id }, stranger)), {
      status: 403,
      error: "This challenge isn't yours to decline.",
    });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
    assert.deepEqual(await notificationsOf(host), []);
  });

  test("a match that isn't a challenge can't be declined, even by its host (403)", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    assert.equal((await errorOf(await decline({ id: match.id }, host))).status, 403);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("when the invitee accepts on another device first, the decline is refused (409), the match goes on and nobody is told", async () => {
    const { host, invitee, match } = await challenge();
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { status: "active", guest_id: invitee.id, guest_name: "Invitee" }),
      () => decline({ id: match.id }, invitee),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), { status: 409, error: "The challenge changed. Refresh and try again." });
    assert.deepEqual(status(await storedMatch(match.id)), { status: "active", guest_id: invitee.id, version: 1 });
    assert.deepEqual(await notificationsOf(host), []);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await decline({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't decline (401): the challenge stays open", async () => {
    const { match } = await challenge();
    assert.equal((await errorOf(await decline({ id: match.id }, null))).status, 401);
    assert.deepEqual(status(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const { invitee, match } = await challenge();
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await decline(body, invitee)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(status(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });
});
