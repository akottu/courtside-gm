/**
 * Action: a player calls time once the move clock has run out (POST
 * /api/match, { op: "timeout", id }). Whoever hasn't moved passes (or has
 * their pick placed, or a player nominated, for them), the miss is counted
 * against them, and after enough misses in a row the CPU plays their seat.
 * In an async match only the player who's waiting may call it; in a live one,
 * anyone. Runs against the local Supabase stack: real sign-in, real database,
 * the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { sealedPool } from "@/domain/pvp/pvpEngine";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  agoIso,
  bidsOf,
  insertBid,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  placingState,
  setMatch,
  storedMatch,
  waitingMatch,
  watchRequests,
} from "../../helpers/matchApi";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const timeout = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "timeout", ...body }, player));

const MINUTE = 60_000;
const ranOut = () => agoIso(MINUTE);
const stillRunning = () => new Date(Date.now() + MINUTE).toISOString();

/** The parts of a match calling time changes. */
const clock = (m: MatchRow) => ({
  turn: m.turn,
  picks: m.state?.history.length ?? 0,
  host_misses: m.host_misses,
  guest_misses: m.guest_misses,
  host_cpu: m.host_cpu,
  guest_cpu: m.guest_cpu,
  version: m.version,
});

const future = (iso: string | null) => iso !== null && new Date(iso).getTime() > Date.now();

/**
 * Starting state: a signed-in host who bid $`amount` this round, and a guest
 * who hasn't, with the clock `deadline`.
 */
async function hostBidGuestLate(deadline: string, over: Partial<MatchRow> = {}, amount = 3) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const match = await activeMatch(host.id, guest, { host_bid_in: true, round_deadline: deadline, ...over });
  await insertBid(match.id, host.id, amount);
  return { host, guest, match };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "timeout" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("once the clock runs out, the late guest passes: the host's bid wins the player, the miss counts and a new clock starts", async () => {
    const { host, match } = await hostBidGuestLate(ranOut());
    const res = await timeout({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const after = await storedMatch(match.id);
    assert.deepEqual(clock(after), {
      turn: 1,
      picks: 1,
      host_misses: 0,
      guest_misses: 1,
      host_cpu: false,
      guest_cpu: false,
      version: 2,
    });
    const [round] = after.state!.history;
    assert.deepEqual([round.winner, round.amountPaid, round.cpuPassed], ["user", 3, true]);
    assert.ok(future(after.round_deadline), "the next round has its own clock");
  });

  test("a second miss in a row hands the late player's seat to the CPU, which bids for them in the next round", async () => {
    const { host, guest, match } = await hostBidGuestLate(ranOut(), { guest_misses: 1 });
    assert.equal((await timeout({ id: match.id }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.guest_misses, after.guest_cpu, after.turn, after.guest_bid_in], [2, true, 1, true]);
    const cpuBids = (await bidsOf(match.id)).filter((b) => b.user_id === guest);
    assert.deepEqual(
      cpuBids.map((b) => b.turn),
      [1],
      "the CPU's bid for the guest is in for the new round",
    );
  });

  test("in a live match the late player can call time on themselves: they pass and the miss is theirs", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, {
      format: "live",
      guest_bid_in: true,
      host_ready: true,
      guest_ready: true,
      round_deadline: ranOut(),
    });
    await insertBid(match.id, guest, 2);
    assert.equal((await timeout({ id: match.id }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.turn, after.host_misses, after.guest_misses], [1, 1, 0]);
    assert.equal(after.state!.history[0].winner, "cpu");
  });

  test("in a sealed match, the player with no list passes on everyone and the draft is played out", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "sealed", host_bid_in: true, round_deadline: ranOut() });
    const list = sealedPool(match.state!).map((p) => ({ player_id: p.id, passed: false, amount: 1 }));
    const { error } = await admin
      .from("match_bids")
      .insert({ match_id: match.id, turn: 0, user_id: host.id, passed: false, amount: 0, list });
    assert.equal(error, null);
    assert.equal((await timeout({ id: match.id }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.status, after.guest_misses, after.turn], ["done", 1, 1]);
    assert.ok(after.series && after.winner_id, "the series was played and has a winner");
  });

  test("out of time to nominate, the best player left goes up for the late player and bidding starts", async () => {
    const host = await newSignedInPlayer();
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host.id, guest.id, { mode: "nomination", round_deadline: ranOut() });
    // The seed decides who nominates first; the other player calls time on them.
    const late = match.state!.nomination!.next;
    const caller = late === "user" ? guest : host;
    const best = [...match.state!.queue].sort((a, b) => b.rating - a.rating)[0];
    assert.equal((await timeout({ id: match.id }, caller)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(
      [after.state!.phase, after.state!.currentPlayer?.id, late === "user" ? after.host_misses : after.guest_misses],
      ["bidding", best.id, 1],
    );
    assert.ok(future(after.round_deadline), "bidding has a fresh clock");
  });

  test("out of time to place, the late player's pick goes in its best slot and the draft moves on", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { round_deadline: ranOut() });
    const state = placingState(match.state!, "user", [2, 4]);
    await setMatch(match.id, { state });
    assert.equal((await timeout({ id: match.id }, guest)).status, 200);
    const after = await storedMatch(match.id);
    const placed = after.state!.userRoster.flatMap((e, slot) => (e ? [[slot, e.player.id]] : []));
    assert.equal(placed.length, 1);
    assert.ok([2, 4].includes(placed[0][0] as number), `placed in slot ${placed[0][0]}`);
    assert.deepEqual(
      [placed[0][1], after.state!.phase, after.host_misses],
      [state.pendingEntry!.player.id, "bidding", 1],
    );
  });

  test("calling time on a match that isn't waiting on a move changes nothing", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { status: "cancelled", round_deadline: ranOut() });
    assert.equal((await timeout({ id: match.id }, host)).status, 200);
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("before the clock runs out, calling time is refused (400) and the late player can still move", async () => {
    const { host, match } = await hostBidGuestLate(stillRunning());
    assert.deepEqual(await errorOf(await timeout({ id: match.id }, host)), {
      status: 400,
      error: "The clock hasn't run out yet.",
    });
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });

  test("in an async match the late player can't call time on themselves (400)", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id, { host_bid_in: true, round_deadline: ranOut() });
    await insertBid(match.id, host, 3);
    assert.deepEqual(await errorOf(await timeout({ id: match.id }, guest)), {
      status: 400,
      error: "The clock hasn't run out yet.",
    });
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });

  test("someone outside the match can't call time (403)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const match = await activeMatch(host, guest, { host_bid_in: true, round_deadline: ranOut() });
    assert.deepEqual(await errorOf(await timeout({ id: match.id }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });

  test("a match nobody has joined has no clock to call (nothing changes)", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id, { round_deadline: ranOut() });
    assert.equal((await timeout({ id: match.id }, host)).status, 200);
    assert.deepEqual((await storedMatch(match.id)).version, 0);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await timeout({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't call time (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest, { host_bid_in: true, round_deadline: ranOut() });
    assert.equal((await errorOf(await timeout({ id: match.id }, null))).status, 401);
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the clock isn't called", async () => {
    const { host, match } = await hostBidGuestLate(ranOut());
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await timeout(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(clock(await storedMatch(match.id)), clock(match));
  });
});
