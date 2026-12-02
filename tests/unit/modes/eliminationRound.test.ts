// Closing an elimination Gauntlet round (resolveEliminationRound, with
// eliminationTier and eliminationStandings; src/domain/pvp/groupGauntlet.ts):
// the lowest team score goes out each round until one GM is left.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  eliminationStandings,
  eliminationTier,
  resolveEliminationRound,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import {
  eliminationField as field,
  eliminationOpts as opts,
  eliminationScores as play,
  HOUR_MS,
  NOW,
} from "../../helpers/pvp";

test("once everyone still in has played, the lowest team score goes out and the next round opens a day later", () => {
  const g = play(field(3), { u0: [85, 0], u1: [80, 3], u2: [90, 1] });

  const r = resolveEliminationRound(g, opts())!;

  assert.deepEqual(r.result.out, ["u1"]);
  assert.equal(r.done, false);
  assert.equal(r.gauntlet.elimination!.round, 2);
  assert.equal(r.gauntlet.players.find((p) => p.userId === "u1")!.status, "out");
  assert.equal(r.gauntlet.deadline, new Date(NOW + 24 * HOUR_MS).toISOString());
});

test("a round waits while anyone still in hasn't played it", () => {
  const g = play(field(3), { u0: [85, 0], u1: [80, 3] });

  assert.equal(resolveEliminationRound(g, opts()), null);
});

test("tied for last on score, the GM with more money left survives", () => {
  const r = resolveEliminationRound(play(field(3), { u0: [80, 2], u1: [80, 5], u2: [90, 0] }), opts())!;

  assert.deepEqual(r.result.out, ["u0"]);
});

test("dead even for last on score and money, nobody goes out that round", () => {
  const r = resolveEliminationRound(play(field(3), { u0: [80, 2], u1: [80, 2], u2: [90, 0] }), opts())!;

  assert.deepEqual(r.result.out, []);
  assert.ok(r.result.tie);
  assert.equal(r.gauntlet.players.filter((p) => p.status === "playing").length, 3);
});

test("the final two dead even play another round, still at the final tier", () => {
  const r = resolveEliminationRound(play(field(2), { u0: [88, 1], u1: [88, 1] }), opts())!;

  assert.equal(r.done, false);
  assert.equal(r.gauntlet.rounds[1].difficulty, "legend");
});

test("at the deadline, everyone who hasn't played is out, and the one who played wins", () => {
  const r = resolveEliminationRound(play(field(3), { u0: [70, 0] }), opts(true))!;

  assert.deepEqual([...r.result.out].sort(), ["u1", "u2"]);
  assert.ok(r.result.forfeit);
  assert.ok(r.done);
  assert.equal(r.gauntlet.players.find((p) => p.userId === "u0")!.status, "cleared");
});

test("if nobody plays by the deadline, everyone goes out together and nobody wins", () => {
  const none = resolveEliminationRound(field(2), opts(true))!;

  assert.ok(none.done);
  assert.ok(none.gauntlet.players.every((p) => p.status === "out"));
  assert.deepEqual(
    eliminationStandings(none.gauntlet.players).map((p) => p.place),
    [1, 1],
  );
});

test("eight GMs take seven rounds, Rookie up to Legend, and finish in a full order", () => {
  let g: GauntletState = field(8);
  const tiers: string[] = [];
  for (let k = 0; k < 20; k++) {
    tiers.push(g.rounds[g.elimination!.round - 1].difficulty);
    const alive = g.players.filter((p) => p.status === "playing");
    g = play(
      g,
      Object.fromEntries(alive.map((p) => [p.userId, [Number(p.userId.slice(1)) + 70, 0] as [number, number]])),
    );
    const r = resolveEliminationRound(g, opts())!;
    g = r.gauntlet;
    if (r.done) break;
  }

  assert.equal(g.elimination!.results.length, 7);
  assert.deepEqual(tiers, ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"]);
  const places = eliminationStandings(g.players);
  assert.deepEqual(
    places.map((p) => p.userId),
    ["u7", "u6", "u5", "u4", "u3", "u2", "u1", "u0"],
  );
  assert.deepEqual(
    places.map((p) => p.place),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
});

test("the CPU tier is Rookie for a full field and Legend for the final two", () => {
  assert.equal(eliminationTier(8, 8).difficulty, "rookie");
  assert.equal(eliminationTier(2, 8).difficulty, "legend");
  assert.equal(eliminationTier(2, 2).difficulty, "legend");
});

test("a Gauntlet from before elimination rounds (no elimination info) isn't resolved this way", () => {
  const { elimination: _, ...legacy } = play(field(3), { u0: [1, 0], u1: [2, 0], u2: [3, 0] });

  assert.equal(resolveEliminationRound(legacy, opts()), null);
});

test("an out-of-range field still gets a ladder tier: more GMs alive than started is Rookie, a field of 1 Legend", () => {
  assert.equal(eliminationTier(9, 8).difficulty, "rookie");
  assert.equal(eliminationTier(1, 1).difficulty, "legend");
  assert.equal(eliminationTier(0, 8).difficulty, "legend");
});
