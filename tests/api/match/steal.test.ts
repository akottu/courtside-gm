/**
 * Action: in a Steal match, the player on offer takes (or lets go) the player
 * the other side just won (POST /api/match, { op: "steal", id, take }). Taking
 * him moves him to their roster for nothing and the other side's money is gone; either way the draft moves
 * on to the next player. Runs against the local Supabase stack: real sign-in,
 * real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { advanceAfterReveal, resolveRound } from "@/domain/draft/draft";
import type { MatchRow } from "@/domain/pvp/pvp";
import { withSeed } from "@/domain/rng";
import type { Roster } from "@/domain/types";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  setMatch,
  storedMatch,
  watchRequests,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const steal = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "steal", ...body }, player));

/** Starting state: a Steal match where the guest just won the first player for $6, so the host may take him for $9. */
async function offered(hostId: string, guestId: string) {
  const match = await activeMatch(hostId, guestId, { mode: "steal" });
  const state = withSeed("steal-api", () =>
    advanceAfterReveal(resolveRound(match.state!, { passed: false, amount: 1 }, { passed: false, amount: 6 })),
  );
  await setMatch(match.id, { state });
  return { ...match, state };
}

/** The parts of a match a steal changes. */
const board = (m: MatchRow) => ({
  phase: m.state?.phase,
  hostRoster: m.state?.userRoster.map((e) => e?.player.id ?? null),
  guestRoster: m.state?.cpuRoster.map((e) => e?.player.id ?? null),
  budgets: [m.state?.userBudget, m.state?.cpuBudget],
  version: m.version,
});

/** The players on a roster, by id. */
const ids = (roster: Roster) => roster.flatMap((e) => (e ? [e.player.id] : []));

describe('POST /api/match { op: "steal" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host steals the guest's player for nothing, the guest's money is gone, and the next player comes up", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await offered(host.id, guest);
    assert.equal(match.state.phase, "stealing");
    const pick = match.state.steal!.offer!.player.id;
    const res = await steal({ id: match.id, take: true }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const after = await storedMatch(match.id);
    assert.deepEqual(ids(after.state!.userRoster), [pick]);
    assert.deepEqual(ids(after.state!.cpuRoster), []);
    assert.deepEqual(
      [after.state!.userBudget, after.state!.cpuBudget],
      [match.state.userBudget, match.state.cpuBudget],
    );
    assert.equal(after.state!.phase, "bidding");
    assert.ok(new Date(after.round_deadline!).getTime() > Date.now(), "the next move has a clock");
  });

  test("letting him go keeps him with the guest and the host's steals", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await offered(host.id, guest);
    const pick = match.state.steal!.offer!.player.id;
    assert.equal((await steal({ id: match.id, take: false }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(ids(after.state!.cpuRoster), [pick]);
    assert.equal(after.state!.steal?.left.user, 2);
    assert.equal(after.state!.phase, "bidding");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("the guest can't decide the host's steal (400), and nothing moves", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await offered(host, guest.id);
    assert.deepEqual(await errorOf(await steal({ id: match.id, take: true }, guest)), {
      status: 400,
      error: "It's your opponent's call.",
    });
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("with no steal on offer, stealing is refused (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { mode: "steal" });
    assert.deepEqual(await errorOf(await steal({ id: match.id, take: true }, host)), {
      status: 400,
      error: "There's no steal on offer.",
    });
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await steal({ id: noSuchMatch(), take: true }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't steal (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await offered(host, guest);
    assert.equal((await errorOf(await steal({ id: match.id, take: true }, null))).status, 401);
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a choice that isn't true or false is refused (400) and nothing moves", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await offered(host.id, guest);
    for (const take of ["yes", 1, null, undefined, {}]) {
      assert.deepEqual(
        await errorOf(await steal({ id: match.id, take }, host)),
        { status: 400, error: "Say whether to steal him." },
        JSON.stringify(take),
      );
    }
    assert.deepEqual(board(await storedMatch(match.id)), board(match));
  });
});
