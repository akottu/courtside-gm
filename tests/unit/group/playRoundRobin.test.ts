// Sealed List's finish (playRoundRobin, src/domain/pvp/groupRoundRobin.ts):
// every GM's team plays every other in a best-of-7, and the standings (series
// won, then point differential) decide the places; first place is champion.
// Invalid input: n/a, the state comes from resolveGroupDraft on the server.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupDraft, type GroupResults, type GroupState } from "@/domain/pvp/groupDraft";
import { playRoundRobin } from "@/domain/pvp/groupRoundRobin";
import { withSeed } from "@/domain/rng";
import { GROUP_STYLES, groupListFor, newGroup } from "../../helpers/pvp";

/** A finished sealed group of `n` GMs. */
function drafted(seed: string, n: number): GroupState {
  const start = newGroup(seed, "hall-of-fame", n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  return withSeed(seed, () => resolveGroupDraft(start, lists));
}
/** Round robins are slow to play and read-only here, so each is played once per file. */
const played = new Map<string, GroupResults>();
function roundRobin(seed: string, n: number): GroupResults {
  const key = `${seed}/${n}`;
  if (!played.has(key))
    played.set(
      key,
      withSeed(`${seed}:rr`, () => playRoundRobin(drafted(seed, n))),
    );
  return played.get(key)!;
}

// ── Happy ────────────────────────────────────────────────────────────

test("every GM plays every other GM exactly once, in groups of 2, 5 and 8", () => {
  for (const n of [2, 5, 8]) {
    const r = roundRobin(n === 8 ? "rr-a" : "rr-small", n);
    assert.equal(r.games!.length, (n * (n - 1)) / 2, `${n} GMs`);
    const pairs = new Set(r.games!.map((g) => [g.a, g.b].sort().join("-")));
    assert.equal(pairs.size, r.games!.length, "no pair twice");
  }
});

test("each GM's wins and losses add up to one series against each other GM, one winner a series", () => {
  const r = roundRobin("rr-a", 8);
  for (const row of r.table!) assert.equal(row.wins + row.losses, 7, `seat ${row.seat}`);
  for (const row of r.table!) {
    const won = r.games!.filter((g) => g.winner === row.seat).length;
    assert.equal(row.wins, won, `seat ${row.seat}`);
  }
});

test("each GM's point differential is the points scored minus allowed over every game it played", () => {
  const r = roundRobin("rr-small", 5);
  for (const row of r.table!) {
    const diff = r.games!.reduce((sum, g) => {
      const margin = g.series!.games.reduce((s, x) => s + x.userScore - x.cpuScore, 0);
      return sum + (g.a === row.seat ? margin : g.b === row.seat ? -margin : 0);
    }, 0);
    assert.equal(row.pointDiff, diff, `seat ${row.seat}`);
  }
});

test("the better seed (higher team rating) has home court in every series", () => {
  const r = roundRobin("rr-b", 8);
  for (const g of r.games!) assert.ok(r.seeds.indexOf(g.a) < r.seeds.indexOf(g.b!), `${g.a} v ${g.b}`);
});

test("the standings go by series won, then point differential, and the places follow them", () => {
  for (const seed of ["rr-a", "rr-b"]) {
    const r = roundRobin(seed, 8);
    const t = r.table!;
    for (let i = 1; i < t.length; i++)
      assert.ok(
        t[i - 1].wins > t[i].wins || (t[i - 1].wins === t[i].wins && t[i - 1].pointDiff >= t[i].pointDiff),
        `${seed}: row ${i}`,
      );
    assert.deepEqual(
      t.map((row) => r.place[row.seat]),
      t.map((_, i) => i + 1),
      seed,
    );
  }
});

test("first in the standings is the champion, in first place, and there's no bracket", () => {
  const r = roundRobin("rr-small", 5);
  assert.equal(r.champion, r.table![0].seat);
  assert.equal(r.place[r.champion], 1);
  assert.deepEqual(r.rounds, []);
});

test("the same draft and seed play out the same", () => {
  const state = drafted("rr-same", 4);
  const a = withSeed("rr-same:rr", () => playRoundRobin(state));
  const b = withSeed("rr-same:rr", () => playRoundRobin(state));
  assert.deepEqual(a.table, b.table);
  assert.deepEqual(a.place, b.place);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a group of two plays one series: its winner is champion, the other second", () => {
  const r = roundRobin("rr-small", 2);
  const [only] = r.games!;
  assert.equal(r.champion, only.winner);
  assert.equal(r.place[only.winner], 1);
  assert.equal(r.place[only.winner === only.a ? only.b! : only.a], 2);
});
