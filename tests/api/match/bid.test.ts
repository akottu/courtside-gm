/**
 * Action: a player in a round-by-round head-to-head match bids on (or passes
 * on) the player up for bid (POST /api/match, { op: "bid", id, passed, amount }).
 * The bid is stored sealed; the round resolves once both bids are in.
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bidInsert,
  bidsOf,
  insertBid,
  matchRequest,
  noSuchMatch,
  notificationsOf,
  opponentNamed,
  storedMatch,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";
import type { MatchRow } from "@/domain/pvp/pvp";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const bid = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "bid", ...body }, player));

/** Starting state: a signed-in host and an opponent in a match at its first bid. */
async function hostAtFirstBid(over: Partial<MatchRow> = {}) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const match = await activeMatch(host.id, guest, over);
  return { host, guest, match, budget: match.state!.userBudget };
}

/** The parts of a match a bid changes. */
const round = (m: MatchRow) => ({
  turn: m.turn,
  host_bid_in: m.host_bid_in,
  guest_bid_in: m.guest_bid_in,
  version: m.version,
  picks: m.state?.history.length ?? 0,
});

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "bid" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the first bid of a round is stored, marks the bidder's side as in, and tells the opponent it's their turn", async () => {
    const { host, guest, match } = await hostAtFirstBid();
    const res = await bid({ id: match.id, passed: false, amount: 7 }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: host.id, passed: false, amount: 7 }]);
    assert.deepEqual(round(await storedMatch(match.id)), {
      turn: 0,
      host_bid_in: true,
      guest_bid_in: false,
      version: 2,
      picks: 0,
    });
    assert.deepEqual(await notificationsOf(guest), [
      { type: "your_turn", title: "Host made a move", link: `/match/${match.id}` },
    ]);
  });

  test("the guest's bid marks the guest's side as in", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const match = await activeMatch(host, guest.id);
    assert.equal((await bid({ id: match.id, passed: false, amount: 3 }, guest)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_bid_in, after.guest_bid_in], [false, true]);
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: guest.id, passed: false, amount: 3 }]);
  });

  test("a pass is stored as a pass for $0", async () => {
    const { host, match } = await hostAtFirstBid();
    assert.equal((await bid({ id: match.id, passed: true, amount: 9 }, host)).status, 200);
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: host.id, passed: true, amount: 0 }]);
  });

  test("a bid of the whole budget is allowed", async () => {
    const { host, match, budget } = await hostAtFirstBid();
    assert.equal((await bid({ id: match.id, passed: false, amount: budget }, host)).status, 200);
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: host.id, passed: false, amount: budget }]);
  });

  test("the second bid of a round resolves it: the player is drafted and the next round opens", async () => {
    const { host, guest, match, budget } = await hostAtFirstBid();
    await insertBid(match.id, guest, 1);
    await admin.from("matches").update({ guest_bid_in: true }).eq("id", match.id);
    assert.equal((await bid({ id: match.id, passed: false, amount: budget }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(round(after), { turn: 1, host_bid_in: false, guest_bid_in: false, version: 2, picks: 1 });
    assert.ok(after.state!.userBudget < budget, "the host, who outbid the guest, paid for the player");
  });

  test("bidding puts a player the CPU was covering for back in control", async () => {
    const { host, match } = await hostAtFirstBid({ host_cpu: true, host_misses: 3 });
    assert.equal((await bid({ id: match.id, passed: false, amount: 2 }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_cpu, after.host_misses], [false, 0]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("the bidder is the signed-in caller: someone outside the match naming the host in the body is refused (400)", async () => {
    const { host, match } = await hostAtFirstBid();
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await bid({ id: match.id, passed: false, amount: 5, userId: host.id }, outsider)), {
      status: 400,
      error: "You're not in this match.",
    });
    assert.deepEqual(await bidsOf(match.id), []);
    assert.deepEqual(round(await storedMatch(match.id)), round(match));
  });

  test("a second bid in the same round is refused (400) and the first one stands", async () => {
    const { host, match } = await hostAtFirstBid();
    await insertBid(match.id, host.id, 4);
    await admin.from("matches").update({ host_bid_in: true }).eq("id", match.id);
    assert.deepEqual(await errorOf(await bid({ id: match.id, passed: false, amount: 9 }, host)), {
      status: 400,
      error: "You've already bid this round.",
    });
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: host.id, passed: false, amount: 4 }]);
  });

  test("when the CPU's bid for the player's seat lands first, the player's bid is refused (409) and they're back in control", async () => {
    const { host, match } = await hostAtFirstBid({ host_cpu: true, host_misses: 3 });
    const { result, raced } = await withRace(
      bidInsert(match.id),
      () => insertBid(match.id, host.id, 2),
      () => bid({ id: match.id, passed: false, amount: 9 }, host),
    );
    assert.equal(raced, 1);
    const { status, error } = await errorOf(result);
    assert.equal(status, 409);
    assert.match(error, /already bid this round/);
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: host.id, passed: false, amount: 2 }]);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_cpu, after.host_misses], [false, 0]);
  });

  test("a player with no budget left can't bid (400)", async () => {
    const { host, match } = await hostAtFirstBid();
    await admin
      .from("matches")
      .update({ state: { ...match.state, userBudget: 0 } })
      .eq("id", match.id);
    assert.equal((await errorOf(await bid({ id: match.id, passed: false, amount: 0 }, host))).status, 400);
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a match nobody has joined yet can't be bid in (400)", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id);
    assert.deepEqual(await errorOf(await bid({ id: match.id, passed: false, amount: 1 }, host)), {
      status: 400,
      error: "This match isn't in progress.",
    });
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a match that's over can't be bid in (400)", async () => {
    const { host, match } = await hostAtFirstBid({ status: "forfeit" });
    assert.deepEqual(await errorOf(await bid({ id: match.id, passed: false, amount: 1 }, host)), {
      status: 400,
      error: "This match isn't in progress.",
    });
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a sealed-list match takes no single bids (400)", async () => {
    const { host, match } = await hostAtFirstBid({ format: "sealed" });
    assert.deepEqual(await errorOf(await bid({ id: match.id, passed: false, amount: 1 }, host)), {
      status: 400,
      error: "This match uses sealed lists.",
    });
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await bid({ id: noSuchMatch(), passed: true }, player))).status, 404);
  });

  test("a signed-out visitor can't bid (401)", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host, guest);
    assert.equal((await errorOf(await bid({ id: match.id, passed: true }, null))).status, 401);
    assert.deepEqual(await bidsOf(match.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a bid that isn't a whole number from $0 to the budget is refused (400) and nothing is stored", async () => {
    const { host, match, budget } = await hostAtFirstBid();
    for (const amount of [-1, 1.5, budget + 1, "ten", "1e9", { n: 5 }, null, true, [], "5", undefined]) {
      const { status, error } = await errorOf(await bid({ id: match.id, passed: false, amount }, host));
      assert.equal(status, 400, JSON.stringify(amount));
      assert.equal(error, `Bid must be a whole number from $0 to $${budget}.`, JSON.stringify(amount));
    }
    assert.deepEqual(await bidsOf(match.id), []);
    assert.deepEqual(round(await storedMatch(match.id)), round(match));
  });

  test("a match id that isn't a short string is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), { not: "a string" }, undefined]) {
      assert.deepEqual(await errorOf(await bid({ id, passed: true }, player)), {
        status: 400,
        error: "Bad match id.",
      });
    }
  });
});
