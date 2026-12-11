/**
 * A cached game history plus the games played since (src/domain/gameRecord
 * mergeNewerGames), as the browser's copy of a history is kept up to date.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeNewerGames } from "@/domain/gameRecord";

const g = (id: string, day: number, note = "") => ({
  id,
  played_at: `2026-12-${String(day).padStart(2, "0")}T12:00:00Z`,
  note,
});

// ── Happy ────────────────────────────────────────────────────────────

test("the games played since go in front of the cached ones, newest first", () => {
  const merged = mergeNewerGames([g("c", 9), g("d", 10)], [g("b", 5), g("a", 3)], 500);
  assert.deepEqual(
    merged.map((x) => x.id),
    ["d", "c", "b", "a"],
  );
});

test("a game in both keeps the fresh copy, once", () => {
  const merged = mergeNewerGames([g("b", 5, "fresh")], [g("b", 5, "cached"), g("a", 3)], 500);
  assert.deepEqual(
    merged.map((x) => [x.id, x.note]),
    [
      ["b", "fresh"],
      ["a", ""],
    ],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("past the limit the oldest games drop off", () => {
  const merged = mergeNewerGames([g("c", 9)], [g("b", 5), g("a", 3)], 2);
  assert.deepEqual(
    merged.map((x) => x.id),
    ["c", "b"],
  );
});

test("nothing new leaves the cached history as it was", () => {
  const cached = [g("b", 5), g("a", 3)];
  assert.deepEqual(mergeNewerGames([], cached, 500), cached);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a limit below zero keeps nothing", () => {
  assert.deepEqual(mergeNewerGames([g("a", 1)], [], -1), []);
});
