import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { createGroupDraft, resolveGroupDraft, type GroupLine, type GroupState } from "@/domain/pvp/groupDraft";
import { playGroupFinish, playRoundRobin } from "@/domain/pvp/groupRoundRobin";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";

const P = playersData as Player[];
const members = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` }));
const bids = (state: GroupState, seat: number): GroupLine[] =>
  state.pool.map((p, i) =>
    (i + seat) % 4 === 0
      ? { player_id: p.id, passed: true, amount: 0 }
      : { player_id: p.id, passed: false, amount: Math.max(0, Math.floor(p.rating / 15) - ((i + seat) % 3)) },
  );
function drafted(seed: string, n: number): GroupState {
  return withSeed(seed, () => {
    const start = createGroupDraft("hall-of-fame", P, members(n));
    return resolveGroupDraft(
      start,
      start.seats.map((_, s) => bids(start, s)),
    );
  });
}

test("Sealed List: every GM plays every other GM exactly once", () => {
  for (const n of [2, 5, 8]) {
    const r = withSeed(`rr-${n}`, () => playRoundRobin(drafted(`rr-d-${n}`, n)));
    assert.equal(r.games!.length, (n * (n - 1)) / 2);
    const pairs = new Set(r.games!.map((g) => [g.a, g.b].sort().join("-")));
    assert.equal(pairs.size, r.games!.length, "no pair twice");
    const totalWins = r.table!.reduce((s, row) => s + row.wins, 0);
    assert.equal(totalWins, r.games!.length, "one winner a series");
    for (const row of r.table!) assert.equal(row.wins + row.losses, n - 1);
    assert.equal(
      r.table!.reduce((s, row) => s + row.pointDiff, 0),
      0,
      "every point scored is a point allowed",
    );
  }
});

test("Sealed List: the standings order by series won, then point differential; first place is the champion", () => {
  const r = withSeed("rr-order", () => playRoundRobin(drafted("rr-order-d", 8)));
  const t = r.table!;
  for (let i = 1; i < t.length; i++)
    assert.ok(t[i - 1].wins > t[i].wins || (t[i - 1].wins === t[i].wins && t[i - 1].pointDiff >= t[i].pointDiff));
  assert.equal(r.champion, t[0].seat);
  assert.equal(r.place[r.champion], 1);
  assert.deepEqual(
    t.map((row) => r.place[row.seat]),
    t.map((_, i) => i + 1),
    "places follow the table",
  );
  assert.deepEqual(r.rounds, [], "no bracket");
});

test("Sealed List: the same draft and seed play out the same; other group games still get a bracket", () => {
  const state = drafted("rr-same-d", 4);
  const a = withSeed("rr-same", () => playRoundRobin(state));
  const b = withSeed("rr-same", () => playRoundRobin(state));
  assert.deepEqual(a.place, b.place);
  assert.ok(withSeed("rr-same", () => playGroupFinish("sealed-list", state)).table);
  const bracket = withSeed("rr-same", () => playGroupFinish("playoff-run", state));
  assert.equal(bracket.table, undefined);
  assert.ok(bracket.rounds.length > 0);
});
