/**
 * Action: showing a GM's picture when it's a legend's jersey (jerseyAvatarPlayer,
 * used by Avatar, AvatarPicker and the bot wardrobe). It parses the text stored
 * in profiles.avatar_url, "jersey:<id>:<team>" or the legacy "jersey:<id>",
 * which is untrusted: anything that isn't a real player's jersey is no jersey.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyAvatarPlayer } from "@/domain/players/jerseyAvatar";
import { realPlayer } from "../../helpers/coreProgression";

const multiTeam = realPlayer((p) => p.teams.length >= 3, "player with three teams");
const [firstTeam, secondTeam, thirdTeam] = multiTeam.teams;
// Taken before any test runs, so a parse that reorders the shared player in place is caught.
const ORIGINAL_TEAMS = [...multiTeam.teams];

// ── Happy path ────────────────────────────────────────────────────────────────

test("'jersey:<id>:<team>' is that player wearing that team's jersey, with his other teams after it", () => {
  const p = jerseyAvatarPlayer(`jersey:${multiTeam.id}:${thirdTeam}`);
  assert.equal(p?.id, multiTeam.id);
  assert.deepEqual(p?.teams, [thirdTeam, firstTeam, secondTeam]);
});

test("the legacy 'jersey:<id>' is that player in his first team's jersey", () => {
  const p = jerseyAvatarPlayer(`jersey:${multiTeam.id}`);
  assert.equal(p?.id, multiTeam.id);
  assert.deepEqual(p?.teams, multiTeam.teams);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a team the player never played for is ignored: he wears his first team's jersey", () => {
  const p = jerseyAvatarPlayer(`jersey:${multiTeam.id}:Flint Tropics`);
  assert.deepEqual(p?.teams, multiTeam.teams);
});

test("a photo URL, 'none' and no picture at all are not jerseys", () => {
  for (const v of ["https://example.com/me.png", "none", "", null, undefined]) {
    assert.equal(jerseyAvatarPlayer(v), null, String(v));
  }
});

test("a jersey of a player id that doesn't exist is no jersey", () => {
  assert.equal(jerseyAvatarPlayer("jersey:99999999:Lakers"), null);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a jersey value with no id, a non-number id or a wrong-case prefix is no jersey", () => {
  for (const v of ["jersey:", "jersey::Lakers", "jersey:abc", "jersey:NaN:Lakers", `JERSEY:${multiTeam.id}`]) {
    assert.equal(jerseyAvatarPlayer(v), null, v);
  }
});

test("an empty team after the id is ignored, not worn as a blank jersey", () => {
  assert.deepEqual(jerseyAvatarPlayer(`jersey:${multiTeam.id}:`)?.teams, multiTeam.teams);
});

test("parsing never changes the stored player's own team list", () => {
  jerseyAvatarPlayer(`jersey:${multiTeam.id}:${thirdTeam}`);
  assert.deepEqual(multiTeam.teams, ORIGINAL_TEAMS);
});
