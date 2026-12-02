// A round-by-round group draft (startGroupRounds and resolveGroupRound,
// src/domain/pvp/groupDraft.ts): one player at a time, only GMs who owe a bid
// send one, and a GM whose clock runs out passes.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  groupCurrentPlayer,
  groupOwing,
  resolveGroupDraft,
  resolveGroupRound,
  startGroupRounds,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { CATEGORIES } from "@/domain/players/categories";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { GROUP_STYLES, groupListFor, newGroup, playGroupRounds } from "../../helpers/pvp";

const strip = (k: string, v: unknown) => (k === "dropped" || k === "timedOut" ? undefined : v);
const teams = (st: GroupState) =>
  st.seats.map((seat) => ({
    budget: seat.budget,
    pending: seat.pending?.length ?? 0,
    players: seat.roster.map((e) => `${e!.player.id}:${e!.paid}`).sort(),
  }));

test("starting a round-by-round draft puts the first pool player up and every GM owes a bid", () => {
  const start = newGroup("rounds-start", "modern-day", 4);

  const s = withSeed("rounds-start", () => startGroupRounds(start));

  assert.equal(groupCurrentPlayer(s)!.id, start.pool[0].id);
  assert.deepEqual(groupOwing(s), [0, 1, 2, 3]);
  assert.equal(s.done, false);
});

test("a GM with no money left owes no bid: their $0 is automatic", () => {
  const start = newGroup("rounds-broke", "modern-day", 3);
  const s = withSeed("rounds-broke", () => startGroupRounds(start));
  const seats = s.seats.map((seat, i) => (i === 1 ? { ...seat, budget: 0 } : seat));

  assert.deepEqual(groupOwing({ ...s, seats }), [0, 2]);
});

test("the highest bid wins the player up and pays it; the next player comes up", () => {
  const start = newGroup("rounds-one", "modern-day", 3);
  const s = withSeed("rounds-one", () => startGroupRounds(start));

  const next = withSeed("rounds-one", () =>
    resolveGroupRound(s, {
      0: { passed: false, amount: 4 },
      1: { passed: false, amount: 6 },
      2: { passed: true, amount: 0 },
    }),
  );

  const h = next.history.at(-1)!;
  assert.deepEqual([h.player.id, h.winner, h.amountPaid, h.how], [start.pool[0].id, 1, 6, "bid"]);
  assert.equal(next.seats[1].budget, STARTING_BUDGET - 6);
  assert.equal(groupCurrentPlayer(next)!.id, start.pool[1].id);
});

test("round-by-round groups resolve exactly like the same bids sent as sealed lists", () => {
  for (const c of CATEGORIES) {
    for (let n = 3; n <= 8; n++) {
      for (const [name, style] of Object.entries(GROUP_STYLES)) {
        // Same seed for both, so slot tie-breaks draw the same random numbers.
        const seed = `r-${c.id}-${n}-${name}`;
        const start = newGroup(seed, c.id, n);
        const lists = start.seats.map((_, seat) => groupListFor(start, seat, style(seat)));

        const sealed = withSeed(seed, () => resolveGroupDraft(start, lists));
        const rounds = withSeed(seed, () => playGroupRounds(start, lists));

        const where = `${c.id}, ${n} GMs, ${name}`;
        assert.ok(rounds.done, where);
        // Same players, prices and budgets; slots can differ (people pick them).
        assert.deepEqual(teams(rounds), teams(sealed), where);
        assert.deepEqual(rounds.priority, sealed.priority, where);
        assert.equal(JSON.stringify(rounds.history, strip), JSON.stringify(sealed.history, strip), where);
      }
    }
  }
});

test("a GM whose clock runs out passes, and the draft still finishes legally", () => {
  const start = newGroup("timeouts", "modern-day", 5);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));

  // Seat 2 never shows up; seat 4 misses every third round.
  const end = withSeed("timeouts", () =>
    playGroupRounds(start, lists, (seat, round) => seat === 2 || (seat === 4 && round % 3 === 0)),
  );

  assert.ok(end.done);
  assert.equal(groupCurrentPlayer(end), null);
  const ids = end.seats.flatMap((s) => s.roster.map((e) => e!.player.id));
  assert.equal(new Set(ids).size, 25);
  const missed = end.history.flatMap((h) => h.bids.filter((b) => b.timedOut));
  assert.ok(missed.some((b) => b.seat === 2) && missed.some((b) => b.seat === 4));
  assert.ok(
    missed.every((b) => b.passed),
    "a missed clock is a pass",
  );
  assert.equal(end.seats[2].budget, STARTING_BUDGET, "a GM who never bid never paid");
});

test("a bid over what the GM has left is cut to what's left, and a negative one to $0", () => {
  const start = newGroup("rounds-clamp", "modern-day", 3);
  const s = withSeed("rounds-clamp", () => startGroupRounds(start));

  const next = withSeed("rounds-clamp", () =>
    resolveGroupRound(s, {
      0: { passed: false, amount: 99 },
      1: { passed: false, amount: -5 },
      2: { passed: true, amount: 0 },
    }),
  );

  const h = next.history.at(-1)!;
  assert.deepEqual([h.winner, h.amountPaid], [0, STARTING_BUDGET]);
  assert.equal(h.bids.find((b) => b.seat === 1)!.amount, 0);
  assert.equal(next.seats[0].budget, 0);
});

test("a finished draft takes no more bids", () => {
  const start = newGroup("rounds-done", "modern-day", 3);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  const end = withSeed("rounds-done", () => playGroupRounds(start, lists));

  assert.throws(() => resolveGroupRound(end, {}), /isn't taking bids/);
});

test("a draft that was never started round by round takes no bids", () => {
  assert.throws(() => resolveGroupRound(newGroup("rounds-unstarted", "modern-day", 3), {}), /isn't taking bids/);
});
