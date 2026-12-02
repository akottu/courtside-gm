// Resolving a sealed group draft from everyone's lists (resolveGroupDraft,
// src/domain/pvp/groupDraft.ts): players come up in pool order, the highest
// bid wins, ties and double passes go to the waiver priority list.
import assert from "node:assert/strict";
import { test } from "node:test";
import { allPassList, resolveGroupDraft, type GroupLine, type GroupState } from "@/domain/pvp/groupDraft";
import { CATEGORIES } from "@/domain/players/categories";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { GROUP_STYLES, groupListFor, newGroup, type GroupStyle } from "../../helpers/pvp";

/** Resolves a fresh group under one seed, every seat bidding by `style`. */
function draft(seed: string, category: string, n: number, style: GroupStyle) {
  const start = newGroup(seed, category, n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, style(seat)));
  return { start, end: withSeed(seed, () => resolveGroupDraft(start, lists)) };
}

const spent = (s: GroupState["seats"][number]) => s.roster.reduce((t, e) => t + (e?.paid ?? 0), 0);

test("3-8 GMs in every game type finish with full rosters, each pool player drafted once, every dollar accounted for", () => {
  for (const c of CATEGORIES) {
    for (let n = 3; n <= 8; n++) {
      for (const [name, style] of Object.entries(GROUP_STYLES)) {
        const where = `${c.id}, ${n} GMs, ${name}`;

        const { start, end } = draft(`g-${c.id}-${n}-${name}`, c.id, n, style);

        assert.equal(start.pool.length, n * 5, where);
        assert.ok(end.done, where);
        assert.ok(
          end.seats.every((s) => s.roster.every(Boolean)),
          `${where}: every roster full`,
        );
        const ids = end.seats.flatMap((s) => s.roster.map((e) => e!.player.id));
        assert.deepEqual([...ids].sort(), start.pool.map((p) => p.id).sort(), `${where}: the pool, once each`);
        for (const s of end.seats) {
          assert.ok(s.budget >= 0, where);
          assert.equal(spent(s) + s.budget, STARTING_BUDGET, where);
        }
      }
    }
  }
});

test("a tie goes to the tied GM highest on the priority list, who then drops to the bottom", () => {
  const { start, end } = draft("prio", "all-decades", 4, GROUP_STYLES.allOnes);

  const [first, second] = end.history;
  assert.equal(first.how, "priority");
  assert.equal(first.winner, start.priority[0], "top of the list wins the first tie");
  assert.equal(first.amountPaid, 1);
  assert.equal(second.winner, start.priority[1], "the next tie goes to the new top of the list");
});

test("everyone passing sends the player to the back once; everyone passing again gives him to the top of priority for $0", () => {
  const { start, end } = draft("allpass", "hall-of-fame", 3, GROUP_STYLES.allPass);

  const rounds = end.history.filter((h) => h.player.id === start.pool[0].id);
  assert.equal(rounds[0].how, "requeued");
  assert.equal(rounds[1].how, "priority");
  assert.equal(rounds[1].winner, start.priority[0]);
  assert.equal(rounds[1].amountPaid, 0);
});

test("a listed bid the GM can no longer afford when the player comes up is dropped and counts as a pass", () => {
  const start = newGroup("dropped", "hall-of-fame", 3);
  const lists: GroupLine[][] = [
    groupListFor(start, 0, (_r, i) => (i < 3 ? 9 : "pass")),
    allPassList(start),
    allPassList(start),
  ];

  const end = withSeed("dropped", () => resolveGroupDraft(start, lists));

  const third = end.history.find((h) => h.player.id === start.pool[2].id)!;
  const bid = third.bids.find((b) => b.seat === 0)!;
  assert.deepEqual([bid.passed, bid.dropped], [true, 9], "only $7 left after two $9 wins");
  assert.equal(end.seats[0].budget, STARTING_BUDGET - 18);
});

test("once only one GM still needs players, the rest of the pool is theirs for free", () => {
  const start = newGroup("free-rest", "hall-of-fame", 3);
  const lists = [groupListFor(start, 0, () => 2), groupListFor(start, 1, () => 2), allPassList(start)];

  const end = withSeed("free-rest", () => resolveGroupDraft(start, lists));

  const free = end.history.filter((h) => h.how === "free");
  assert.equal(free.length, 5);
  assert.ok(free.every((h) => h.winner === 2 && h.amountPaid === 0));
  assert.equal(end.seats[2].budget, STARTING_BUDGET);
});

test("a seat with no list at all passes on everyone and still ends with a full roster", () => {
  const start = newGroup("missing-list", "modern-day", 3);
  const lists = [groupListFor(start, 0, () => 2), groupListFor(start, 1, () => 1)];

  const end = withSeed("missing-list", () => resolveGroupDraft(start, lists));

  assert.ok(end.history.every((h) => h.bids.every((b) => b.seat !== 2 || b.passed)));
  assert.ok(end.seats[2].roster.every(Boolean));
  assert.equal(end.seats[2].budget, STARTING_BUDGET);
});

test("the same lists under the same seed resolve to the same draft", () => {
  const a = draft("replay", "nba-75", 8, GROUP_STYLES.mixed);
  const b = draft("replay", "nba-75", 8, GROUP_STYLES.mixed);

  assert.deepEqual(a.end, b.end);
});
