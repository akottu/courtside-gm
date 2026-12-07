// How a group game's finished draft is played out (playGroupFinish,
// src/domain/pvp/groupRoundRobin.ts): Sealed List plays a round robin and its
// top four then play it off (playRoundRobinPlayoffs); Read the Room and every
// other group mode a seeded bracket.
// Invalid input: an unknown mode gets the bracket (below).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupDraft, type GroupState } from "@/domain/pvp/groupDraft";
import { playGroupFinish, playRoundRobinPlayoffs, RR_PLAYOFF_TEAMS } from "@/domain/pvp/groupRoundRobin";
import { withSeed } from "@/domain/rng";
import { GROUP_STYLES, groupListFor, newGroup } from "../../helpers/pvp";

function drafted(seed: string, n: number): GroupState {
  const start = newGroup(seed, "hall-of-fame", n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  return withSeed(seed, () => resolveGroupDraft(start, lists));
}
const STATE = drafted("finish", 4);

// ── Happy ────────────────────────────────────────────────────────────

test("Read the Room ends in a bracket like Playoff Run: semifinals and a final, no round-robin table", () => {
  const r = withSeed("finish-rr", () => playGroupFinish("read-the-room", STATE));
  assert.equal(r.table, undefined);
  assert.deepEqual(
    r.rounds.map((round) => round.length),
    [2, 1],
  );
  assert.equal(r.champion, r.rounds[1][0].winner);
});

test("Sealed List plays the round robin, then its top four play semifinals (1 v 4, 2 v 3) and a final", () => {
  const six = drafted("finish-six", 6);
  const r = withSeed("finish-sl", () => playGroupFinish("sealed-list", six));
  const order = r.table!.map((row) => row.seat);
  assert.equal(r.games?.length, 15, "every pairing of six");
  const [semis, finals] = r.rounds;
  assert.deepEqual(
    semis.map((s) => [s.a, s.b]),
    [
      [order[0], order[3]],
      [order[1], order[2]],
    ],
  );
  assert.equal(finals.length, 1);
  assert.deepEqual([finals[0].a, finals[0].b].sort(), semis.map((s) => s.winner).sort());
  assert.equal(r.champion, finals[0].winner);
});

test("Sealed List's places: champion, final loser, semifinal losers by standings, then the rest by standings", () => {
  const six = drafted("finish-six", 6);
  const r = withSeed("finish-sl", () => playRoundRobinPlayoffs(six));
  const order = r.table!.map((row) => row.seat);
  const [semis, [final]] = r.rounds;
  const loser = (s: (typeof semis)[number]) => (s.winner === s.a ? s.b : s.a);
  assert.equal(r.place[final.winner], 1);
  assert.equal(r.place[loser(final) as number], 2);
  const out = semis.map(loser) as number[];
  const [better, worse] = out.sort((x, y) => order.indexOf(x) - order.indexOf(y));
  assert.equal(r.place[better], 3);
  assert.equal(r.place[worse], 4);
  order.slice(RR_PLAYOFF_TEAMS).forEach((seat, i) => assert.equal(r.place[seat], RR_PLAYOFF_TEAMS + 1 + i));
  assert.deepEqual([...r.place].sort(), [1, 2, 3, 4, 5, 6], "no two GMs share a place");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a Sealed List of three is too small for playoffs: the round robin's standings stand", () => {
  const three = drafted("finish-three", 3);
  const r = withSeed("finish-3", () => playGroupFinish("sealed-list", three));
  assert.deepEqual(r.rounds, []);
  assert.equal(r.champion, r.table![0].seat);
});

test("Playoff Run gets a bracket and no standings table", () => {
  const r = withSeed("finish-pr", () => playGroupFinish("playoff-run", STATE));
  assert.equal(r.table, undefined);
  assert.ok(r.rounds.length > 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a mode it doesn't know gets the bracket", () => {
  const r = withSeed("finish-x", () => playGroupFinish("not-a-mode", STATE));
  assert.equal(r.table, undefined);
  assert.ok(r.rounds.length > 0);
});
