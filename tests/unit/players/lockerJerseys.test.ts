/**
 * Action: wearing one of a player's jerseys from the locker (AVATAR_JERSEYS, src/domain/players/jerseyAvatar.ts):
 * stored as "jersey:<id>:<team>:<number>" for his other jerseys and read back as him in that team's colors
 * and number; his main jersey stays "jersey:<id>:<team>".
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AVATAR_JERSEYS,
  isLockerJerseyKey,
  jerseyAvatarPlayer,
  jerseyAvatarValue,
  jerseyKey,
} from "@/domain/players/jerseyAvatar";

const jersey = (key: string) => AVATAR_JERSEYS.find((j) => j.key === key)!;

// ── Happy ────────────────────────────────────────────────────────────

test("Kobe's #8 is in the locker right after his #24", () => {
  const at = AVATAR_JERSEYS.findIndex((j) => j.key === "12");
  assert.equal(AVATAR_JERSEYS[at + 1].key, "12-lakers-8");
  assert.deepEqual([jersey("12-lakers-8").player.number, jersey("12-lakers-8").player.teams[0]], [8, "Lakers"]);
});

test("Durant's Warriors #35 is its own jersey, in Warriors colors", () => {
  const kd = jersey("16-warriors-35").player;
  const value = jerseyAvatarValue(kd);
  assert.equal(value, "jersey:16:Warriors:35");
  assert.deepEqual([jerseyAvatarPlayer(value)?.teams[0], jerseyAvatarPlayer(value)?.number], ["Warriors", 35]);
  assert.equal(jerseyKey(value), "16-warriors-35");
});

test("a main jersey is stored and keyed as before", () => {
  const kobe = jersey("12").player;
  assert.equal(jerseyAvatarValue(kobe), "jersey:12:Lakers");
  assert.deepEqual([jerseyKey("jersey:12:Lakers"), jerseyKey("jersey:12")], ["12", "12"]);
});

test("every locker jersey reads back as itself", () => {
  for (const j of AVATAR_JERSEYS) assert.equal(jerseyKey(jerseyAvatarValue(j.player)), j.key, j.key);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a team and number that isn't one of his locker jerseys reads as his main jersey", () => {
  assert.equal(jerseyAvatarPlayer("jersey:12:Lakers:9")?.number, 24);
  assert.equal(jerseyKey("jersey:12:Lakers:9"), "12");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("only the locker's keys are locker jerseys, and a picture that isn't a jersey has no key", () => {
  for (const key of ["12-lakers-9", "12-8", "abc", "", "999999"]) assert.equal(isLockerJerseyKey(key), false, key);
  assert.equal(isLockerJerseyKey("16-nets-7"), true);
  assert.equal(jerseyKey("https://example.com/me.png"), null);
});
