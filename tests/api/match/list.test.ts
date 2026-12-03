/**
 * Action: a player in a sealed-list match submits their list, a bid or a
 * pass on every player in the pool (POST /api/match, { op: "list", id, bids }).
 * The list is stored sealed, in pool order; once both lists are in, the whole
 * draft resolves and the series is played. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow, SealedBid } from "@/domain/pvp/pvp";
import { sealedPool } from "@/domain/pvp/pvpEngine";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bidInsert,
  listsOf,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  ratingsOf,
  setMatch,
  storedMatch,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const submit = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "list", ...body }, player));

/** Starting state: a signed-in host and an opponent in a sealed match waiting on both lists. */
async function sealed(over: Partial<MatchRow> = {}) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const match = await activeMatch(host.id, guest, { format: "sealed", ...over });
  const pool = sealedPool(match.state!);
  return { host, guest, match, pool, budget: match.state!.userBudget };
}

type Pool = ReturnType<typeof sealedPool>;
/** A list bidding `amount` on every player, in pool order. */
const bidOnAll = (pool: Pool, amount: number): SealedBid[] =>
  pool.map((p) => ({ player_id: p.id, passed: false, amount }));
const passOnAll = (pool: Pool): SealedBid[] => pool.map((p) => ({ player_id: p.id, passed: true, amount: 0 }));

/** Starting state (or a competing write): a list already stored for this player. */
async function storeList(matchId: string, userId: string, list: SealedBid[]) {
  const { error } = await admin
    .from("match_bids")
    .insert({ match_id: matchId, turn: 0, user_id: userId, passed: false, amount: 0, list });
  assert.equal(error, null);
}

const progress = (m: MatchRow) => ({
  status: m.status,
  turn: m.turn,
  bidsIn: [m.host_bid_in, m.guest_bid_in],
  version: m.version,
});

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "list" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the first list is stored in pool order and marks the player's side as in; nothing resolves yet", async () => {
    const { host, match, pool } = await sealed();
    const list = bidOnAll(pool, 2);
    list[1] = { player_id: pool[1].id, passed: true, amount: 0 };
    const res = await submit({ id: match.id, bids: [...list].reverse() }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await listsOf(match.id), [{ turn: 0, user_id: host.id, list }]);
    assert.deepEqual(progress(await storedMatch(match.id)), {
      status: "active",
      turn: 0,
      bidsIn: [true, false],
      version: 2,
    });
  });

  test("the second list resolves the whole draft: the series is played and both ratings move", async () => {
    const { host, guest, match, pool } = await sealed({ guest_bid_in: true });
    await storeList(match.id, guest, passOnAll(pool));
    assert.equal((await submit({ id: match.id, bids: bidOnAll(pool, 1) }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual(progress(after), { status: "done", turn: 1, bidsIn: [true, true], version: 2 });
    assert.ok(after.series && after.winner_id, "the series was played and has a winner");
    assert.ok(
      after.state!.userRoster.every((e) => e && e.paid === 1),
      "the host's $1 bids beat the guest's passes until the host's roster filled",
    );
    assert.deepEqual([(await ratingsOf(host.id)).length, (await ratingsOf(guest)).length], [1, 1]);
  });

  test("submitting a list puts a player the CPU was covering for back in control", async () => {
    const { host, match, pool } = await sealed({ host_cpu: true, host_misses: 2 });
    assert.equal((await submit({ id: match.id, bids: passOnAll(pool) }, host)).status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.host_cpu, after.host_misses], [false, 0]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a second list from the same player is refused (400) and the first one stands", async () => {
    const { host, match, pool } = await sealed({ host_bid_in: true });
    await storeList(match.id, host.id, passOnAll(pool));
    assert.deepEqual(await errorOf(await submit({ id: match.id, bids: bidOnAll(pool, 3) }, host)), {
      status: 400,
      error: "You've already submitted your list.",
    });
    assert.deepEqual(await listsOf(match.id), [{ turn: 0, user_id: host.id, list: passOnAll(pool) }]);
  });

  test("when the CPU's list for the player's seat lands first, theirs is refused (409) and the CPU's stands", async () => {
    const { host, match, pool } = await sealed({ host_cpu: true, host_misses: 2 });
    const { result, raced } = await withRace(
      bidInsert(match.id),
      () => storeList(match.id, host.id, passOnAll(pool)),
      () => submit({ id: match.id, bids: bidOnAll(pool, 3) }, host),
    );
    assert.equal(raced, 1);
    assert.deepEqual(await errorOf(result), {
      status: 409,
      error: "You've already submitted your list (or the CPU did for you).",
    });
    assert.deepEqual(await listsOf(match.id), [{ turn: 0, user_id: host.id, list: passOnAll(pool) }]);
  });

  test("a round-by-round match takes no lists (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, { format: "rounds" });
    const pool = sealedPool(match.state!);
    assert.deepEqual(await errorOf(await submit({ id: match.id, bids: passOnAll(pool) }, host)), {
      status: 400,
      error: "This match is played round by round.",
    });
    assert.deepEqual(await listsOf(match.id), []);
  });

  test("a sealed match nobody has joined, or that's over, takes no lists (400)", async () => {
    const host = await newSignedInPlayer();
    const waiting = await waitingMatch(host.id, { format: "sealed" });
    assert.deepEqual(await errorOf(await submit({ id: waiting.id, bids: [] }, host)), {
      status: 400,
      error: "This match isn't taking lists.",
    });
    const { host: other, match, pool } = await sealed();
    await setMatch(match.id, { status: "cancelled" });
    assert.deepEqual(await errorOf(await submit({ id: match.id, bids: passOnAll(pool) }, other)), {
      status: 400,
      error: "This match isn't taking lists.",
    });
    assert.deepEqual([await listsOf(waiting.id), await listsOf(match.id)], [[], []]);
  });

  test("someone outside the match can't submit a list (400)", async () => {
    const { match, pool } = await sealed();
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await submit({ id: match.id, bids: passOnAll(pool) }, outsider)), {
      status: 400,
      error: "You're not in this match.",
    });
    assert.deepEqual(await listsOf(match.id), []);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await submit({ id: noSuchMatch(), bids: [] }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't submit a list (401)", async () => {
    const { match, pool } = await sealed();
    assert.equal((await errorOf(await submit({ id: match.id, bids: passOnAll(pool) }, null))).status, 401);
    assert.deepEqual(await listsOf(match.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a list that isn't a list, misses a player, names one twice or one from outside the pool is refused (400)", async () => {
    const { host, match, pool, budget } = await sealed();
    const all = passOnAll(pool);
    const cases: [unknown, string][] = [
      [undefined, "Bad list."],
      ["all pass", "Bad list."],
      [{ 0: all[0] }, "Bad list."],
      [all.slice(1), "Bid or pass on every player in the pool."],
      [[...all, all[0]], "Your list has a player twice."],
      [
        [...all.slice(1), { player_id: 987654321, passed: true, amount: 0 }],
        "Your list has a player who isn't in this pool.",
      ],
      [[null, ...all.slice(1)], "Your list has a player who isn't in this pool."],
    ];
    for (const amount of [-1, 1.5, budget + 1, "three", undefined]) {
      cases.push([
        [{ ...all[0], passed: false, amount }, ...all.slice(1)],
        `Each bid must be a whole number from $0 to $${budget}.`,
      ]);
    }
    for (const [bids, error] of cases) {
      assert.deepEqual(
        await errorOf(await submit({ id: match.id, bids }, host)),
        { status: 400, error },
        JSON.stringify(bids),
      );
    }
    assert.deepEqual(await listsOf(match.id), []);
    assert.deepEqual(progress(await storedMatch(match.id)), progress(match));
  });

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of [undefined, 7, "x".repeat(65)]) {
      assert.deepEqual(
        await errorOf(await submit({ id, bids: [] }, player)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(id),
      );
    }
  });
});
