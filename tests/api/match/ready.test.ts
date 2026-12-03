/**
 * Action: a player in a live head-to-head match taps Ready (POST /api/match,
 * { op: "ready", id }). Their side is marked ready and the opponent is told;
 * once both are ready the shot clock starts. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { LIVE_BID_SECONDS, type MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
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

const ready = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "ready", ...body }, player));

const readiness = (m: MatchRow) => ({
  host_ready: m.host_ready,
  guest_ready: m.guest_ready,
  clock: m.round_deadline !== null,
  version: m.version,
});

/** Seconds from now until the stored deadline. */
const secondsLeft = (m: MatchRow) => (new Date(m.round_deadline!).getTime() - Date.now()) / 1000;

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "ready" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the first player to tap Ready is marked ready, the clock doesn't start, and the opponent is told", async () => {
    const host = await newSignedInPlayer();
    await nameProfile(host.id, "Eager");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live" });
    const res = await ready({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(readiness(await storedMatch(match.id)), {
      host_ready: true,
      guest_ready: false,
      clock: false,
      version: 2,
    });
    assert.deepEqual(await notificationsOf(guest), [
      { type: "your_turn", title: "Eager is ready for your live match!", link: `/match/${match.id}` },
    ]);
  });

  test("when the second player taps Ready, the shot clock starts with the default seconds", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { format: "live", host_ready: true });
    assert.equal((await ready({ id: match.id }, guest)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(readiness(after), { host_ready: true, guest_ready: true, clock: true, version: 2 });
    const left = secondsLeft(after);
    assert.ok(left > LIVE_BID_SECONDS - 5 && left <= LIVE_BID_SECONDS, `${left}s left`);
  });

  test("the clock that starts is the match's own shot clock", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live", shot_clock: 45, guest_ready: true });
    assert.equal((await ready({ id: match.id }, host)).status, 200);
    const left = secondsLeft(await storedMatch(match.id));
    assert.ok(left > 40 && left <= 45, `${left}s left`);
  });

  test("Ready in a match that isn't live changes nothing", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "rounds" });
    assert.equal((await ready({ id: match.id }, host)).status, 200);
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
    assert.deepEqual(await notificationsOf(guest), []);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("Ready in a live match that's over changes nothing and tells nobody", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live", status: "cancelled" });
    assert.equal((await ready({ id: match.id }, host)).status, 200);
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
    assert.deepEqual(await notificationsOf(guest), []);
  });

  test("someone outside the match can't mark it ready (403)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await activeMatch(host, guest, { format: "live" });
    assert.deepEqual(await errorOf(await ready({ id: match.id }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
  });

  test("a host alone in a match nobody has joined changes nothing by tapping Ready", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id, { format: "live" });
    assert.equal((await ready({ id: match.id }, host)).status, 200);
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
  });

  test("when the match keeps changing under every try, Ready is refused (409) and the player isn't marked ready", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live" });
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id),
      () => ready({ id: match.id }, host),
    );
    assert.equal(raced, 5, "one competing write before each of the five tries");
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Try again." });
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_ready, after.version], [false, 6]);
    assert.deepEqual(await notificationsOf(guest), []);
  });

  test("when the opponent taps Ready at the same moment, the retry sees it and starts the clock", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live" });
    let once = false;
    const { result, raced } = await withRace(
      (req) => !once && versionCheckedWrite(match.id)(req),
      async () => {
        once = true;
        await bumpMatch(match.id, { guest_ready: true });
      },
      () => ready({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.equal(result.status, 200);
    assert.deepEqual(readiness(await storedMatch(match.id)), {
      host_ready: true,
      guest_ready: true,
      clock: true,
      version: 3,
    });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await ready({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't mark anyone ready (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest, { format: "live" });
    assert.equal((await errorOf(await ready({ id: match.id }, null))).status, 401);
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and nobody is marked ready", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "live" });
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await ready(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(readiness(await storedMatch(match.id)), readiness(match));
  });
});
