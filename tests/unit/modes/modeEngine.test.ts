/**
 * Action: finding how a rated mode runs (src/domain/modes/modeEngines modeEngine), and Standard's strength and
 * series that every mode without its own uses (standardStrength, standardSeries).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_ENGINES, modeEngine, standardSeries, standardStrength } from "@/domain/modes/modeEngines";
import { createMatchDraft, LIVE_ONLY_MODES } from "@/domain/modes/modes";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import { withSeed } from "@/domain/rng";
import { getPool } from "@/domain/players/pools";
import type { Roster } from "@/domain/types";

const entry = (i: number) => ({ player: getPool("modern-day")[i], paid: 1, userBid: 1, cpuBid: 0 });

test("a rated mode's engine is its own entry", () => {
  assert.equal(modeEngine("blacktop"), MODE_ENGINES.blacktop);
  assert.equal(modeEngine("blacktop").seriesTitle, "Game to 21");
});

test("an unknown id plays as Standard, as gameMode falls back to Standard", () => {
  assert.equal(modeEngine("no-such-mode"), MODE_ENGINES.standard);
});

test("a name every object has isn't a mode: 'constructor' plays as Standard, not as Object's constructor", () => {
  assert.equal(modeEngine("constructor"), MODE_ENGINES.standard);
  assert.equal(modeEngine("toString"), MODE_ENGINES.standard);
});

test("Standard's strength is the players' strength plus their chemistry (teammates count for more)", () => {
  // The first five same-team players, in a pool with a real franchise mix, whose roster has chemistry.
  const found = ["all-stars", "champions", "dynasty", "modern-day"]
    .flatMap((category) => {
      const pool = getPool(category);
      return Array.from(new Set(pool.map((p) => p.teams[0]))).map((team) => ({
        category,
        roster: pool
          .filter((p) => p.teams[0] === team)
          .slice(0, 5)
          .map((player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 })) as Roster,
      }));
    })
    .find(({ roster, category }) => roster.length === 5 && chemistryBoost(roster, category) > 0)!;
  const { roster, category } = found;
  const chemistry = chemistryBoost(roster, category);
  assert.ok(chemistry > 0, "the roster has chemistry");
  assert.equal(standardStrength(roster, category), teamStrength(roster) + chemistry);
});

test("Standard's series with a big edge for one side goes that side's way, whichever side it is", () => {
  const play = (adjust: { user: number; cpu: number }) =>
    withSeed("standard-series", () => {
      const draft = createMatchDraft("standard", "modern-day");
      const five = (from: number): Roster => [0, 1, 2, 3, 4].map((i) => entry(from + i));
      return standardSeries({ ...draft, userRoster: five(0), cpuRoster: five(5) }, adjust).winner;
    });
  assert.deepEqual([play({ user: 50, cpu: -50 }), play({ user: -50, cpu: 50 })], ["user", "cpu"]);
});

test("only Mystery hides its players, and only Falling Price and Bidding War bid their own way (so live only)", () => {
  const ids = Object.keys(MODE_ENGINES) as (keyof typeof MODE_ENGINES)[];
  assert.deepEqual(
    ids.filter((id) => modeEngine(id).hiddenPlayers),
    ["mystery"],
  );
  assert.deepEqual(
    ids.filter((id) => modeEngine(id).bidding).map((id) => [id, modeEngine(id).bidding]),
    [
      ["bidding-war", "war"],
      ["falling-price", "falling"],
    ],
  );
  assert.deepEqual([...LIVE_ONLY_MODES].sort(), ["bidding-war", "falling-price"]);
});

test("the series of Luxury Tax, One-Man Show and Locker Room carries their adjustment; other modes have none", () => {
  const ids = Object.keys(MODE_ENGINES) as (keyof typeof MODE_ENGINES)[];
  assert.deepEqual(ids.filter((id) => modeEngine(id).seriesAdjust).sort(), [
    "locker-room",
    "luxury-tax",
    "one-man-show",
  ]);
});
