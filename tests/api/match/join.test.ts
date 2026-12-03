/**
 * Action: a signed-in player joins a waiting head-to-head match (POST /api/match,
 * { op: "join", id }), which starts the draft. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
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

const join = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "join", ...body }, player));

/** The parts of a match a join changes. */
const seats = (m: Awaited<ReturnType<typeof storedMatch>>) => ({
  status: m.status,
  guest_id: m.guest_id,
  version: m.version,
});

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "join" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("joining a waiting match seats the caller as guest, starts the draft and tells the host", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    await nameProfile(guest.id, "Joiner");
    const match = await waitingMatch(host);
    const res = await join({ id: match.id }, guest);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: match.id });
    const after = await storedMatch(match.id);
    assert.deepEqual(
      { ...seats(after), guest_name: after.guest_name, turn: after.turn, phase: after.state?.phase },
      { status: "active", guest_id: guest.id, version: 1, guest_name: "Joiner", turn: 0, phase: "bidding" },
    );
    assert.deepEqual(await notificationsOf(host), [
      { type: "match_invite", title: "Joiner joined your match", link: `/match/${match.id}` },
    ]);
  });

  test("the player a challenge was sent to can join it", async () => {
    const host = await opponentNamed("Host");
    const invitee = await newSignedInPlayer();
    const match = await waitingMatch(host, { invitee_id: invitee.id });
    assert.equal((await join({ id: match.id }, invitee)).status, 200);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "active", guest_id: invitee.id, version: 1 });
  });

  // Only the host needs the mode unlocked (docs/standards/violations.md, "Only the host needs the unlocks").
  test("a player who hasn't opened the match's mode can still join it", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await waitingMatch(host, { mode: "downhill" });
    const res = await join({ id: match.id }, guest);
    assert.equal(res.status, 200);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "active", guest_id: guest.id, version: 1 });
  });

  test("joining a match you're already the guest of changes nothing and tells nobody", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id);
    const res = await join({ id: match.id }, guest);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: match.id });
    assert.deepEqual(seats(await storedMatch(match.id)), seats(match));
    assert.deepEqual(await notificationsOf(host), []);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a host can't join their own match (400): it stays waiting", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    assert.deepEqual(await errorOf(await join({ id: match.id }, host)), {
      status: 400,
      error: "You can't join your own match.",
    });
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("a match someone else already joined can't be joined (400) and keeps its guest", async () => {
    const host = await opponentNamed("Host");
    const first = await opponentNamed("First");
    const late = await newSignedInPlayer();
    const match = await activeMatch(host, first);
    assert.deepEqual(await errorOf(await join({ id: match.id }, late)), {
      status: 400,
      error: "This match has already started.",
    });
    assert.deepEqual(seats(await storedMatch(match.id)), seats(match));
  });

  test("a challenge sent to someone else can't be joined (400): it stays waiting", async () => {
    const host = await opponentNamed("Host");
    const invitee = await opponentNamed("Invitee");
    const stranger = await newSignedInPlayer();
    const match = await waitingMatch(host, { invitee_id: invitee });
    assert.deepEqual(await errorOf(await join({ id: match.id }, stranger)), {
      status: 400,
      error: "This challenge is for someone else.",
    });
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await join({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("when another player joins first, the late joiner is refused (400) and the first one keeps the seat", async () => {
    const host = await opponentNamed("Host");
    const rival = await opponentNamed("Rival");
    const late = await newSignedInPlayer();
    const match = await waitingMatch(host);
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { status: "active", guest_id: rival, guest_name: "Rival" }),
      () => join({ id: match.id }, late),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), { status: 400, error: "This match has already started." });
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "active", guest_id: rival, version: 1 });
    assert.deepEqual(await notificationsOf(host), [], "the host isn't told the late joiner joined");
  });

  test("when the match keeps changing underneath, joining gives up with a 409 after retrying and tells nobody", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await waitingMatch(host);
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id),
      () => join({ id: match.id }, guest),
    );
    assert.deepEqual(await errorOf(result), { status: 409, error: "Someone else just joined this match." });
    assert.ok(raced > 1, `it retries (${raced} tries)`);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: raced });
    assert.deepEqual(await notificationsOf(host), []);
  });

  test("a signed-out visitor can't join (401) and the match stays waiting", async () => {
    const host = await opponentNamed("Host");
    const match = await waitingMatch(host);
    assert.equal((await errorOf(await join({ id: match.id }, null))).status, 401);
    assert.deepEqual(seats(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const body of [{}, { id: 5 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await join(body, player)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
  });

  test(
    "a match id that isn't a uuid is refused as a bad id (400), not a server error",
    { todo: "violations.md: a malformed match id is a 500 that leaks the database error" },
    async () => {
      const player = await newSignedInPlayer();
      assert.deepEqual(await errorOf(await join({ id: "not-a-uuid" }, player)), {
        status: 400,
        error: "Bad match id.",
      });
    },
  );
});
