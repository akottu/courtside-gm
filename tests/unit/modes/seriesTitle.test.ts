/**
 * seriesTitle (src/domain/modes/modes.ts): the heading over a finished
 * head-to-head's results: Blacktop plays one game to 21, every other mode a
 * seven-game series.
 *
 * No sad path: a label lookup.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME_MODES, seriesTitle, type GameModeId } from "@/domain/modes/modes";

// ── Happy ────────────────────────────────────────────────────────────

test("Blacktop's single game is a game to 21", () => {
  assert.equal(seriesTitle("blacktop"), "Game to 21");
});

test("every other mode is a seven-game series", () => {
  for (const m of GAME_MODES.filter((x) => x.id !== "blacktop")) assert.equal(seriesTitle(m.id), "7-Game Series", m.id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an unknown mode id reads as a seven-game series", () => {
  assert.equal(seriesTitle("pickup" as GameModeId), "7-Game Series");
});
