// Read the Room's draft (resolveGroupDraft with rule "median", from
// createGroupDraft; src/domain/pvp/groupDraft.ts): each player goes to the
// median of the bids made (the lower middle one on an even count) at that
// price; a tie there goes to whoever has more money left, then the priority list.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createGroupDraft, resolveGroupDraft, type GroupLine, type GroupState } from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { members } from "../../helpers/pvp";

const POOL = "modern-day";
const room = (seed: string, n: number, median = true) =>
  withSeed(seed, () => createGroupDraft(POOL, getPool(POOL), members(n), median ? "median" : undefined));

/** Lists where each seat bids `bids[seat]` (a number, or "pass") on the first player and passes on the rest. */
function firstPlayerLists(state: GroupState, bids: (number | "pass")[]): GroupLine[][] {
  const first = state.pool[0].id;
  return state.seats.map((_, seat) =>
    state.pool.map((p) =>
      p.id === first && bids[seat] !== "pass"
        ? { player_id: p.id, passed: false, amount: bids[seat] as number }
        : { player_id: p.id, passed: true, amount: 0 },
    ),
  );
}
const firstRound = (state: GroupState, bids: (number | "pass")[]) =>
  withSeed("r", () => resolveGroupDraft(state, firstPlayerLists(state, bids))).history[0];

// ── Happy ────────────────────────────────────────────────────────────

test("three bids: the middle one wins and pays it", () => {
  const h = firstRound(room("room-odd", 3), [9, 2, 5]);
  assert.deepEqual([h.winner, h.amountPaid, h.how], [2, 5, "bid"]);
});

test("four bids: the lower of the middle two wins", () => {
  const h = firstRound(room("room-even", 4), [1, 7, 3, 12]);
  assert.deepEqual([h.winner, h.amountPaid], [2, 3]);
});

test("passes aren't counted: the median is of the bids made", () => {
  const h = firstRound(room("room-passes", 5), ["pass", 8, "pass", 2, 6]);
  assert.deepEqual([h.winner, h.amountPaid], [4, 6]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a tie at the median goes to whoever has more money left, and the priority list isn't used", () => {
  const s = room("room-tie", 3);
  const richer = { ...s, seats: s.seats.map((seat, i) => (i === 2 ? { ...seat, budget: 30 } : seat)) };
  const h = firstRound(richer, [4, 4, 4]);
  assert.deepEqual([h.winner, h.amountPaid, h.how], [2, 4, "bid"]);
});

test("a tie with the same money goes to the priority list", () => {
  const s = room("room-tie-even", 3);
  const h = firstRound(s, [4, 4, 1]);
  assert.equal(
    h.winner,
    s.priority.find((seat) => seat === 0 || seat === 1),
  );
});

test("without the median rule (Sealed List), the highest bid still wins", () => {
  const h = firstRound(room("room-off", 3, false), [9, 2, 5]);
  assert.deepEqual([h.winner, h.amountPaid], [0, 9]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a Read the Room draft is marked as one from the start; a Sealed List draft isn't", () => {
  assert.equal(room("room-mark", 3).rule, "median");
  assert.equal("rule" in room("room-unmarked", 3, false), false);
});

test("every room plays out: full rosters, the pool once each, no one overspent", () => {
  for (let n = 3; n <= 8; n++) {
    const s = room(`room-full-${n}`, n);
    const lists = s.seats.map((_, seat) =>
      s.pool.map((p, i) => ({ player_id: p.id, passed: (i + seat) % 4 === 0, amount: 1 + ((i * 7 + seat * 3) % 9) })),
    );
    const end = withSeed(`room-full-${n}`, () => resolveGroupDraft(s, lists));
    assert.ok(end.done);
    assert.ok(
      end.seats.every((seat) => seat.roster.every(Boolean) && seat.budget >= 0),
      `${n} GMs`,
    );
    const ids = end.seats.flatMap((seat) => seat.roster.map((e) => e!.player.id));
    assert.deepEqual([...ids].sort(), s.pool.map((p) => p.id).sort());
  }
});
