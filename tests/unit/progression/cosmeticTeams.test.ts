/**
 * Action: the locker's teams (src/domain/progression/franchises.ts): the 30 franchises and the retro
 * teams, their place A to Z, and their colors for name colors, rings, banners and courts.
 *
 * Sad path: an id that isn't a team's. Invalid input: an empty id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { teamPalette } from "@/domain/players/jerseyColors";
import { cosmeticTeamIndex, cosmeticTeamLook, isCosmeticTeam, RETRO_TEAMS } from "@/domain/progression/franchises";

// ── Happy path ────────────────────────────────────────────────────────────────

test("franchises and retro teams are both locker teams, in A to Z order", () => {
  assert.ok(isCosmeticTeam("LAL") && isCosmeticTeam("SEA"));
  assert.ok(cosmeticTeamIndex("PHI") < cosmeticTeamIndex("BOS"), "76ers first");
  assert.equal(cosmeticTeamIndex("VAN"), cosmeticTeamIndex("MEM") + 1, "Vancouver beside Memphis");
});

test("a franchise's colors are its team look; a retro team's are its own", () => {
  const lakers = teamPalette("Lakers");
  assert.deepEqual(cosmeticTeamLook("LAL"), {
    body: lakers.body,
    trim: lakers.trim,
    inner: lakers.inner ?? lakers.trim,
  });
  assert.deepEqual(cosmeticTeamLook("SEA"), RETRO_TEAMS.find((r) => r.id === "SEA")!.look);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an id that isn't a team's", () => {
  assert.equal(isCosmeticTeam("gold"), false);
  assert.equal(cosmeticTeamIndex("gold"), -1);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an empty id is no team", () => {
  assert.equal(isCosmeticTeam(""), false);
  assert.equal(cosmeticTeamIndex(""), -1);
});
