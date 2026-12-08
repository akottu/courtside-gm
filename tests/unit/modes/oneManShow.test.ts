// One-Man Show's scoring (src/domain/modes/oneManShow.ts): the star (best
// rating once position fit is counted) counts double, the other four half, on
// the same scale as Standard; the series adds the difference on.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ONE_MAN_REST_WEIGHT,
  ONE_MAN_STAR_WEIGHT,
  oneManAdjust,
  oneManStrength,
  starOf,
} from "@/domain/modes/oneManShow";
import { getPool } from "@/domain/players/pools";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";

const POOL = getPool("modern-day");
/** A player who plays every position, at this rating (no position penalty anywhere). */
const anywhere = (rating: number, i: number): Player => ({
  ...POOL[i],
  rating,
  positions: ["PG", "SG", "SF", "PF", "C"],
});
const roster = (ratings: (number | null)[]): Roster =>
  ratings.map((r, i) => (r === null ? null : { player: anywhere(r, i), paid: 1, userBid: 1, cpuBid: 0 }));

// ── Happy ───────────────────────────────────────────────────────────

test("the star counts double and the rest half: 95 and four 80s score 87.5, not Standard's 83", () => {
  const team = roster([95, 80, 80, 80, 80]);
  assert.equal(ONE_MAN_STAR_WEIGHT, 2);
  assert.equal(ONE_MAN_REST_WEIGHT, 0.5);
  assert.equal(oneManStrength(team), 87.5);
  assert.equal(teamStrength(team), 83);
  assert.equal(starOf(team)?.player.rating, 95);
});

test("five equal players score what they would in Standard", () => {
  const team = roster([84, 84, 84, 84, 84]);
  assert.equal(oneManStrength(team), teamStrength(team));
});

test("the series adds each side's difference from Standard: a one-star team gains on a balanced one", () => {
  const lean = oneManAdjust({ userRoster: roster([95, 80, 80, 80, 80]), cpuRoster: roster([83, 83, 83, 83, 83]) });
  assert.equal(lean.user, 4.5);
  assert.equal(lean.cpu, 0);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the star is judged after position fit: a 92 out of position can lose it to a 90 in position", () => {
  const center: Player = { ...POOL[0], rating: 92, positions: ["C"] };
  const team: Roster = [
    { player: center, paid: 1, userBid: 1, cpuBid: 0 }, // a center at point guard
    { player: anywhere(90, 1), paid: 1, userBid: 1, cpuBid: 0 },
    null,
    null,
    null,
  ];
  assert.equal(starOf(team)?.player.rating, 90);
});

// ── Invalid input ───────────────────────────────────────────────────

test("an empty roster has no star, and empty spots count as zeros as in Standard", () => {
  assert.equal(starOf(roster([null, null, null, null, null])), null);
  assert.equal(oneManStrength(roster([null, null, null, null, null])), 0);
  assert.equal(oneManStrength(roster([90, null, null, null, null])), (2 * 90) / 4);
});
