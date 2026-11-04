import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "../data/players.json";
import { CATEGORIES } from "../lib/categories";
import {
  allPassList,
  createGroupDraft,
  groupRatingChanges,
  maxGroupSize,
  playBracket,
  resolveGroupDraft,
  validateGroupList,
  type GroupLine,
  type GroupState,
} from "../lib/groupDraft";
import { setSeed } from "../lib/rng";
import { STARTING_BUDGET, type Player } from "../lib/types";

const P = playersData as Player[];
const members = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` }));
const seeded = <T>(seed: string, fn: () => T): T => {
  setSeed(seed);
  try {
    return fn();
  } finally {
    setSeed(null);
  }
};
const listFor = (state: GroupState, seat: number, f: (rating: number, i: number) => number | "pass"): GroupLine[] =>
  state.pool.map((p, i) => {
    const v = f(p.rating, i);
    return v === "pass" ? { player_id: p.id, passed: true, amount: 0 } : { player_id: p.id, passed: false, amount: v };
  });

function play(seed: string, category: string, n: number, style: (seat: number) => (r: number, i: number) => number | "pass") {
  return seeded(seed, () => {
    const start = createGroupDraft(category as any, P, members(n));
    const lists = start.seats.map((_, seat) => listFor(start, seat, style(seat)));
    const end = resolveGroupDraft(start, lists);
    return { start, end, results: playBracket(end) };
  });
}

const styles = [
  (seat: number) => (r: number, i: number) => ((i + seat) % 5 === 0 ? "pass" : Math.max(0, Math.floor(r / 12) - ((i + seat) % 4))),
  (seat: number) => (r: number, i: number) => (seat % 2 ? Math.floor(r / 20) : i < 3 ? 9 : "pass"),
  () => () => 1, // everyone bids $1 on everything: ties everywhere
  () => () => "pass" as const, // everyone passes everything
] as const;

test("every game type supports 8 GMs now that NBA 75 is complete", () => {
  for (const c of CATEGORIES) assert.equal(maxGroupSize(c.id, P), 8, c.id);
});

test("group drafts finish with legal rosters for 3-8 GMs in every game type", () => {
  for (const c of CATEGORIES) {
    for (let n = 3; n <= 8; n++) {
      for (let k = 0; k < styles.length; k++) {
        const { start, end, results } = play(`g-${c.id}-${n}-${k}`, c.id, n, styles[k]);
        assert.equal(start.pool.length, n * 5);
        assert.ok(end.done);
        const ids = end.seats.flatMap((s) => s.roster.map((e) => {
          assert.ok(e, "every roster full");
          return e!.player.id;
        }));
        assert.equal(new Set(ids).size, n * 5, "each player drafted exactly once");
        for (const s of end.seats) {
          assert.ok(s.budget >= 0);
          assert.equal(s.roster.reduce((t, e) => t + e!.paid, 0) + s.budget, STARTING_BUDGET);
        }
        // Bracket: one champion, everyone placed, series count = n - 1.
        const played = results.rounds.flat().filter((s) => s.b !== null);
        assert.equal(played.length, n - 1, "a knockout of n teams has n-1 series");
        assert.ok(results.place.every((p) => p >= 1));
        assert.equal(results.place.filter((p) => p === 1).length, 1);
        assert.equal(results.place[results.champion], 1);
      }
    }
  }
});

test("ties go to waiver priority, and the winner drops to the bottom", () => {
  const { start, end } = play("prio", "all-decades", 4, styles[2]);
  const first = end.history[0];
  assert.equal(first.how, "priority");
  assert.equal(first.winner, start.priority[0], "top of the list wins the first tie");
  assert.equal(first.amountPaid, 1);
  const second = end.history[1];
  assert.equal(second.winner, start.priority[1], "next tie goes to the new top of the list");
});

test("everyone passing: back of the line once, then priority takes them for $0", () => {
  const { start, end } = play("allpass", "hall-of-fame", 3, styles[3]);
  const firstPlayer = start.pool[0].id;
  const rounds = end.history.filter((h) => h.player.id === firstPlayer);
  assert.equal(rounds[0].how, "requeued");
  assert.equal(rounds[1].how, "priority");
  assert.equal(rounds[1].amountPaid, 0);
});

test("bracket seeding and byes", () => {
  for (const [n, byes] of [[3, 1], [4, 0], [5, 3], [6, 2], [7, 1], [8, 0]] as const) {
    const { results } = play(`b-${n}`, "all-decades", n, styles[0]);
    const first = results.rounds[0];
    assert.equal(first.filter((s) => s.b === null).length, byes, `${n} GMs -> ${byes} byes`);
    // Byes go to the top seeds.
    const byeSeats = first.filter((s) => s.b === null).map((s) => s.a);
    assert.deepEqual(byeSeats.map((s) => results.seeds.indexOf(s)).sort(), Array.from({ length: byes }, (_, i) => i));
    // Higher seed is always side a (home court).
    for (const s of results.rounds.flat()) if (s.b !== null) assert.ok(results.seeds.indexOf(s.a) < results.seeds.indexOf(s.b));
    // Seeds ordered by team rating.
    const r = results.seeds.map((s) => results.teamRatings[s]);
    assert.deepEqual(r, [...r].sort((x, y) => y - x));
  }
});

test("group matches replay identically from the seed", () => {
  const a = play("replay", "nba-75", 8, styles[0]);
  const b = play("replay", "nba-75", 8, styles[0]);
  assert.deepEqual(a.end, b.end);
  assert.deepEqual(a.results, b.results);
});

test("ratings are zero-sum across the group", () => {
  const { results } = play("elo", "modern-day", 6, styles[0]);
  const changes = groupRatingChanges(results, () => 1000);
  assert.equal(changes.reduce((t, c) => t + c, 0), 0);
  assert.ok(changes[results.champion] > 0);
});

test("lists are validated against the pool", () => {
  const start = seeded("v", () => createGroupDraft("hall-of-fame", P, members(3)));
  const good = listFor(start, 0, () => 2);
  assert.equal(validateGroupList(start, good).length, 15);
  assert.throws(() => validateGroupList(start, good.slice(1)));
  assert.throws(() => validateGroupList(start, [...good.slice(1), good[0], good[0]]));
  assert.throws(() => validateGroupList(start, good.map((b, i) => (i ? b : { ...b, amount: 99 }))));
  assert.equal(allPassList(start).every((l) => l.passed), true);
});
