/**
 * Action: which of today's 30 franchises a team name belongs to (franchiseOf:
 * franchise achievements and the bot wardrobe's team taste). Old names count
 * for the franchise they became (SuperSonics → Thunder, Bullets → Wizards),
 * and "SuperSonics/Thunder" style names go by the first name.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FRANCHISES, franchiseOf } from "@/domain/progression/cosmetics";

// ── Happy path ────────────────────────────────────────────────────────────────

test("each current team is its own franchise", () => {
  for (const f of FRANCHISES) assert.equal(franchiseOf(f.team), f.id, f.team);
});

test("an old name counts for the franchise it became", () => {
  assert.deepEqual(["SuperSonics", "Bullets", "Royals", "Braves", "Nationals", "Bobcats"].map(franchiseOf), [
    "OKC",
    "WAS",
    "SAC",
    "LAC",
    "PHI",
    "CHA",
  ]);
});

test("a moved or renamed team ('SuperSonics/Thunder', 'Hornets/Pelicans') goes by its first name", () => {
  assert.equal(franchiseOf("SuperSonics/Thunder"), "OKC");
  assert.equal(franchiseOf("Hornets/Pelicans"), "CHA");
  assert.equal(franchiseOf("Bullets/Wizards"), "WAS");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a defunct team that became no franchise, and a movie team, belong to none", () => {
  for (const t of ["Stags", "Packers", "Flint Tropics"]) assert.equal(franchiseOf(t), null, t);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no team, an empty name, a wrong-case name and Object built-in names belong to none", () => {
  for (const t of [null, undefined, "", "lakers", "toString", "constructor"]) {
    assert.equal(franchiseOf(t), null, String(t));
  }
});
