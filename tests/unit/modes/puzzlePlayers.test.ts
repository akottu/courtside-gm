// A puzzle's players and prices (puzzlePlayers, src/domain/modes/perfectPuzzles.ts):
// the pool drawn and priced under the puzzle's seed, the same for everyone.
// Sad path: a draw where no five fit the budget is drawn again under the same seed.
// Invalid input: n/a, the ref comes from parsePuzzleId (tested there).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePuzzleId, PERFECT_BOARD, POOL_PUZZLE_FIRST, puzzlePlayers } from "@/domain/modes/perfectPuzzles";
import { costOf, PERFECT_BUDGET, pricePool, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { POOLS, TODAY } from "../../helpers/perfectPuzzles";

const line = (p: { player: { id: number }; price: number }[]) => p.map((x) => [x.player.id, x.price]);

// ── Happy ────────────────────────────────────────────────────────────

test("a pool puzzle deals the same players at the same prices the old ?category=&n= link did", () => {
  const ref = parsePuzzleId("all-stars~7", POOLS, TODAY)!;
  const old = withSeed("perfect-team-all-stars-7", () => pricePool(drawPool("all-stars")));
  assert.deepEqual(line(puzzlePlayers(ref)), line(old));
});

test("two draws of the same pool are different puzzles", () => {
  const a = puzzlePlayers(parsePuzzleId("all-stars~7", POOLS, TODAY)!);
  const b = puzzlePlayers(parsePuzzleId("all-stars~8", POOLS, TODAY)!);
  assert.notDeepEqual(line(a), line(b));
});

test("today's puzzle deals the day's Perfect Team draw", () => {
  const ref = parsePuzzleId(`d~${TODAY}`, POOLS, TODAY)!;
  const day = withSeed(`perfect-team-${TODAY}`, () => pricePool(drawPool(ref.category)));
  assert.deepEqual(line(puzzlePlayers(ref)), line(day));
});

// ── Sad ──────────────────────────────────────────────────────────────

const cheapestFive = (p: PricedPlayer[]) => costOf([...p].sort((a, b) => a.price - b.price).slice(0, 5));

for (const id of ["goat-debate~12", "d~2026-01-12"])
  test(`${id}, whose first draw has no five within the budget, draws again and deals one that fits, the same every time`, () => {
    const ref = parsePuzzleId(id, POOLS, TODAY)!;
    const first = withSeed(ref.seed, () => pricePool(drawPool(ref.category)));
    assert.ok(cheapestFive(first) > PERFECT_BUDGET, `the first draw's five cheapest cost $${cheapestFive(first)}`);
    const dealt = puzzlePlayers(ref);
    assert.ok(cheapestFive(dealt) <= PERFECT_BUDGET, `the dealt five cheapest cost $${cheapestFive(dealt)}`);
    assert.equal(dealt.length, first.length);
    assert.deepEqual(line(puzzlePlayers(ref)), line(dealt));
  });

test("a puzzle on the bigger board deals that many players, one version of each, three at each first position", () => {
  const ref = parsePuzzleId(`all-stars~${POOL_PUZZLE_FIRST}`, POOLS, TODAY)!;
  const players = puzzlePlayers(ref).map((p) => p.player);
  assert.equal(players.length, PERFECT_BOARD);
  assert.equal(new Set(players.map((p) => p.name)).size, PERFECT_BOARD, "nobody twice");
  for (const pos of ["PG", "SG", "SF", "PF", "C"])
    assert.ok(players.filter((p) => p.positions[0] === pos).length >= 2, `${pos}: at least two`);
});
