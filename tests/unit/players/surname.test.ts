/** Action: a player's surname for a tight spot (src/domain/players/names.ts surname). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { surname } from "@/domain/players/names";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a name's last word is its surname", () => {
  assert.deepEqual(["Michael Jordan", "Shai Gilgeous-Alexander", "Karl-Anthony Towns"].map(surname), [
    "Jordan",
    "Gilgeous-Alexander",
    "Towns",
  ]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a suffix isn't a surname: Marcus Morris Sr. is Morris, Gary Trent Jr. is Trent", () => {
  assert.deepEqual(
    ["Marcus Morris Sr.", "Gary Trent Jr.", "Larry Nance Jr", "Glen Rice III", "Kenny Anderson IV"].map(surname),
    ["Morris", "Trent", "Nance", "Rice", "Anderson"],
  );
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("one word, extra spaces or a name that is only a suffix still gives a word", () => {
  assert.deepEqual(["Nenê", "  Michael   Jordan  ", "Jr."].map(surname), ["Nenê", "Jordan", "Jr."]);
});
