/**
 * Configuration: every rated mode shows up in the same order everywhere modes
 * are listed: the New game list, the profile's ratings (RATING_BOARDS_IN_ORDER)
 * and the Modes tab follow the catalog (src/domain/modes/catalog.ts), and every
 * head-to-head mode has a rating board, so a new mode can't show up on one
 * screen and not another.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_CATALOG, RATING_BOARDS_IN_ORDER, modeRatingFormat, modesFor } from "@/domain/modes/catalog";
import { GAME_MODES } from "@/domain/modes/modes";

test("the profile's ratings list the head-to-head modes in the New game list's order", () => {
  const newGame = modesFor("cpu")
    .filter((m) => m.kind === "1v1")
    .map((m) => modeRatingFormat(m.id));
  const profile = RATING_BOARDS_IN_ORDER.map((b) => b.id).filter((id) => newGame.includes(id));
  assert.deepEqual(profile, newGame);
});

test("every playable head-to-head mode is in the catalog with a rating board on the profile", () => {
  const boards = new Set(RATING_BOARDS_IN_ORDER.map((b) => b.id));
  for (const m of GAME_MODES.filter((g) => g.available)) {
    assert.ok(
      MODE_CATALOG.some((c) => modeRatingFormat(c.id) === m.id),
      `${m.id}: not in the catalog`,
    );
    assert.ok(boards.has(m.id), `${m.id}: no rating board on the profile`);
  }
});
