// Playing a Starting Five Grid (playGrid, fitsSquare; src/domain/modes/startingGrid.ts):
// a right guess fills its square, a wrong one spends a guess; each player once; nine guesses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fitsSquare, GRID_GUESSES, makeGrid, playGrid, squareAnswers, type Grid } from "@/domain/modes/startingGrid";

const GRID: Grid = makeGrid("grid-test-play");
const answer = (row: number, col: number, skip: number[] = []) =>
  squareAnswers(GRID.rows[row], GRID.cols[col]).find((id) => !skip.includes(id))!;
/** Someone in neither of square (0,0)'s pools. */
const nobody = 999_999;

// ── Happy ────────────────────────────────────────────────────────────

test("a player in both pools fills the square", () => {
  const id = answer(0, 0);
  assert.equal(fitsSquare(GRID, 0, 0, id), true);
  const { filled, used } = playGrid(GRID, [{ row: 0, col: 0, playerId: id }]);
  assert.equal(filled[0][0], id);
  assert.equal(used, 1);
});

test("every square can be filled with nine right guesses", () => {
  const used: number[] = [];
  const guesses = GRID.rows.flatMap((_, r) =>
    GRID.cols.map((_, c) => {
      const id = squareAnswers(GRID.rows[r], GRID.cols[c]).find((x) => !used.includes(x))!;
      used.push(id);
      return { row: r, col: c, playerId: id };
    }),
  );
  assert.equal(
    playGrid(GRID, guesses)
      .filled.flat()
      .filter((x) => x !== null).length,
    9,
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a wrong player spends a guess and leaves the square open", () => {
  assert.equal(fitsSquare(GRID, 0, 0, nobody), false);
  const { filled, used } = playGrid(GRID, [{ row: 0, col: 0, playerId: nobody }]);
  assert.equal(filled[0][0], null);
  assert.equal(used, 1);
});

test("a player already used can't fill a second square, even one he fits", () => {
  const id = answer(0, 0);
  const second = GRID.cols.findIndex((_, c) => c > 0 && fitsSquare(GRID, 0, c, id));
  const col = second === -1 ? 1 : second;
  const { filled, used } = playGrid(GRID, [
    { row: 0, col: 0, playerId: id },
    { row: 0, col, playerId: id },
  ]);
  assert.equal(filled[0][col], null);
  assert.equal(used, 2);
});

test("a filled square can't be filled again", () => {
  const a = answer(0, 0);
  const b = answer(0, 0, [a]);
  const { filled } = playGrid(GRID, [
    { row: 0, col: 0, playerId: a },
    { row: 0, col: 0, playerId: b },
  ]);
  assert.equal(filled[0][0], a);
});

test("guesses past the ninth don't count", () => {
  const wrong = Array.from({ length: GRID_GUESSES }, () => ({ row: 0, col: 0, playerId: nobody }));
  const { filled, used } = playGrid(GRID, [...wrong, { row: 0, col: 0, playerId: answer(0, 0) }]);
  assert.equal(used, GRID_GUESSES);
  assert.equal(filled[0][0], null);
});
