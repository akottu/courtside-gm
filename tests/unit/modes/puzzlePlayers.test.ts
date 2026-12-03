// A puzzle's players and prices (puzzlePlayers, src/domain/modes/perfectPuzzles.ts):
// the pool drawn and priced under the puzzle's seed, the same for everyone.
// Sad path / invalid input: n/a, the ref comes from parsePuzzleId (tested there).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePuzzleId, puzzlePlayers } from "@/domain/modes/perfectPuzzles";
import { pricePool } from "@/domain/modes/perfectTeam";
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
