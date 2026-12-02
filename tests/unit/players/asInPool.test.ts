/**
 * Action: a player as he appears in a pool (asInPool, used by the share card's
 * lineup, whose pool id comes from the public share link's `c=` parameter):
 * the pool's own jersey if he has one there, his current jersey in Modern Day,
 * the team's jersey in a team-legends theme, otherwise his usual one; the
 * pool's own rating always applies.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { asInPool } from "@/domain/players/categories";
import type { Player } from "@/domain/types";
import { realPlayer } from "../../helpers/coreProgression";

const base = realPlayer(
  (p) => p.teams.length >= 3 && p.teams.includes("Lakers") && p.teams[0] !== "Lakers",
  "player who played for the Lakers later",
);
/** A player made for the test, starting from a real one: teams like [X, Y, "Lakers"]. */
const player = (over: Partial<Player> = {}): Player => ({
  ...base,
  number: 6,
  rating: 90,
  poolRatings: undefined,
  poolJerseys: undefined,
  current: undefined,
  ...over,
});
const [first, second] = base.teams;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool's own jersey puts that team first, with that number", () => {
  const p = asInPool(player({ poolJerseys: { champions: { team: second, number: 13 } } }), "champions");
  assert.equal(p.teams[0], second);
  assert.equal(p.number, 13);
  assert.deepEqual([...p.teams].sort(), [...base.teams].sort(), "same teams, no duplicate");
});

test("in Modern Day a player wears his current team's jersey and number", () => {
  const p = asInPool(player({ current: { team: "Rockets", number: 1 } }), "modern-day");
  assert.equal(p.teams[0], "Rockets");
  assert.equal(p.number, 1);
});

test("in a team-legends theme a player who played there wears that team's jersey", () => {
  const p = asInPool(player(), "lakers-legends");
  assert.equal(p.teams[0], "Lakers");
  assert.equal(p.teams.filter((t) => t === "Lakers").length, 1);
});

test("a pool's own rating replaces his usual one", () => {
  assert.equal(asInPool(player({ poolRatings: { "2010s-stars": 96 } }), "2010s-stars").rating, 96);
});

test("a pool's own rating applies with a pool jersey too", () => {
  const p = asInPool(
    player({ poolRatings: { champions: 93 }, poolJerseys: { champions: { team: second, number: 13 } } }),
    "champions",
  );
  assert.deepEqual([p.rating, p.teams[0]], [93, second]);
});

test("a pool's own jersey wins over the current one, even in Modern Day", () => {
  const p = asInPool(
    player({ current: { team: "Rockets", number: 1 }, poolJerseys: { "modern-day": { team: second, number: 8 } } }),
    "modern-day",
  );
  assert.deepEqual([p.teams[0], p.number], [second, 8]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a pool with nothing special for him leaves him as he is", () => {
  const p = player({ poolRatings: { "2010s-stars": 96 }, poolJerseys: { champions: { team: second, number: 13 } } });
  assert.deepEqual(asInPool(p, "hall-of-fame"), p);
});

test("a team-legends theme for a team he never played for leaves his jersey alone", () => {
  assert.equal(asInPool(player(), "spurs-legends").teams[0], first);
});

test("outside Modern Day his current team doesn't change his jersey", () => {
  const p = asInPool(player({ current: { team: "Rockets", number: 1 } }), "hall-of-fame");
  assert.deepEqual([p.teams[0], p.number], [first, 6]);
});

test("Modern Day without a current team leaves his jersey alone", () => {
  assert.equal(asInPool(player(), "modern-day").teams[0], first);
});

test("the player passed in isn't changed", () => {
  const p = player({ poolJerseys: { champions: { team: second, number: 13 } } });
  const before = structuredClone(p);
  asInPool(p, "champions");
  assert.deepEqual(p, before);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown or empty pool id leaves him as he is", () => {
  const p = player({ poolRatings: { champions: 93 }, poolJerseys: { champions: { team: second, number: 13 } } });
  assert.deepEqual(asInPool(p, "no-such-pool"), p);
  assert.deepEqual(asInPool(p, ""), p);
});

test(
  "a pool id that is a name every object has (toString, constructor) leaves him as he is",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    const p = player({ poolRatings: { champions: 93 }, poolJerseys: { champions: { team: second, number: 13 } } });
    for (const id of ["toString", "constructor"]) assert.deepEqual(asInPool(p, id), p, id);
  },
);
