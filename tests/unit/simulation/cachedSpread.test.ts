/**
 * cachedSpread: spreadOf, remembered by the kind of team, its size and who the
 * players are (and how they're rated), so a series doesn't recompute it for
 * every game. Callers pass one strength formula per kind.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { LUCK, cachedSpread } from "@/domain/simulation/luck";
import type { Player } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";

const average = (team: Player[]) => team.reduce((s, p) => s + p.rating, 0) / team.length;
const best = (team: Player[]) => Math.max(...team.map((p) => p.rating));
const four = () => [90, 80, 70, 60].map((r) => madeUpPlayer(r, ["SF"]));

// ── Happy ────────────────────────────────────────────────────────────

test("the spread is the best split's gap, by the given strength", () => {
  assert.equal(cachedSpread("cs-happy", four(), 2, average), 85 - 65);
});

test("the same kind, size and players are worked out once: a second call gets the first answer", () => {
  const players = four();
  assert.equal(cachedSpread("cs-once", players, 2, average), 20);
  // A different formula for the same kind is not consulted: the remembered spread comes back.
  assert.equal(
    cachedSpread("cs-once", [...players].reverse(), 2, () => 0),
    20,
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a different kind of team, or a different size, is worked out on its own", () => {
  const players = [90, 80, 70, 40].map((r) => madeUpPlayer(r, ["SF"]));
  assert.equal(cachedSpread("cs-kind-a", players, 2, average), 85 - 55);
  assert.equal(cachedSpread("cs-kind-b", players, 2, best), 90 - 70);
  assert.equal(cachedSpread("cs-kind-a", players, 1, average), 90 - (80 + 70 + 40) / 3);
});

test("the same players rated differently are worked out again", () => {
  const players = four();
  assert.equal(cachedSpread("cs-rated", players, 2, average), 20);
  const rerated = players.map((p) => ({ ...p, rating: p.rating === 60 ? 40 : p.rating }));
  assert.equal(cachedSpread("cs-rated", rerated, 2, average), 85 - 55);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no players count as the minimum spread", () => {
  assert.equal(cachedSpread("cs-empty", [], 2, average), LUCK.minSpread);
});
