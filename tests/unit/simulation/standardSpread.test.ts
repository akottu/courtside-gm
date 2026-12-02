/**
 * standardSpread: the spread for a Standard series, the best five that both
 * rosters' players make (seated in their best slots) against the rest, as an
 * average over the five slots. Cached by who the players are and how they're rated.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { LUCK, standardSpread } from "@/domain/simulation/luck";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";
import { FIVE_POSITIONS, naturalFive } from "../../helpers/coreSim";

// ── Happy ────────────────────────────────────────────────────────────

test("a five of 90s against a five of 70s allows a 20-point spread", () => {
  assert.equal(standardSpread(naturalFive(90), naturalFive(70)), 20);
});

test("the best five is picked from both rosters, not taken as drafted", () => {
  // Each roster has two 90s and three 70s; the best five is the four 90s plus a 70.
  const user = naturalFive(90, 90, 70, 70, 70);
  const cpu = naturalFive(70, 70, 70, 90, 90);
  assert.equal(standardSpread(user, cpu), (4 * 90 + 70) / 5 - 70);
});

test("the same players give the same spread, whichever side and slot they're on", () => {
  const user = naturalFive(91, 85, 80, 77, 72);
  const cpu = naturalFive(88, 84, 79, 75, 70);
  assert.equal(standardSpread(cpu, user), standardSpread(user, cpu));
  assert.equal(standardSpread([...user].reverse(), cpu), standardSpread(user, cpu));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("empty slots count as zero in the average", () => {
  // Six players who can play anywhere (five 90s, one 60), so three a side:
  // 90+90+90 against 90+90+60, each over five slots.
  const anywhere = (r: number) => madeUpPlayer(r, FIVE_POSITIONS);
  const user = rosterOf([90, 90, 90, 90, 90].map(anywhere));
  const cpu = rosterOf([anywhere(60), null, null, null, null]);
  assert.equal(standardSpread(user, cpu), (270 - 240) / 5);
});

test("the same players rated differently get their own spread, not a remembered one", () => {
  const user = naturalFive(90);
  const cpu = naturalFive(70);
  assert.equal(standardSpread(user, cpu), 20);
  const rerated = cpu.map((e) => (e ? { ...e, player: { ...e.player, rating: 80 } } : e));
  assert.equal(standardSpread(user, rerated), 10);
});

// ── Invalid input ────────────────────────────────────────────────────

test("two empty rosters count as the minimum spread", () => {
  const empty = [null, null, null, null, null];
  assert.equal(standardSpread(empty, empty), LUCK.minSpread);
  assert.equal(standardSpread([], []), LUCK.minSpread);
});
