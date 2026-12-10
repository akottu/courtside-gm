/**
 * Action: wearing another number a legend wore (ALT_JERSEYS, src/domain/players/jerseyAvatar.ts): Kobe's
 * #8, Jordan's #45, LeBron's #6. Each is its own locker jersey ("jersey:12-8"), stored as
 * "jersey:<id>:<team>:<number>" and read back as him in that number and team.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AVATAR_JERSEYS,
  isAltJerseyKey,
  jerseyAvatarPlayer,
  jerseyAvatarValue,
  jerseyKey,
} from "@/domain/players/jerseyAvatar";

const kobe8 = AVATAR_JERSEYS.find((j) => j.key === "12-8")!;

// ── Happy ────────────────────────────────────────────────────────────

test("Kobe's #8 is in the locker right after his #24, in Lakers colors", () => {
  const at = AVATAR_JERSEYS.findIndex((j) => j.key === "12");
  assert.equal(AVATAR_JERSEYS[at + 1].key, "12-8");
  assert.deepEqual([kobe8.player.name, kobe8.player.number, kobe8.player.teams[0]], ["Kobe Bryant", 8, "Lakers"]);
});

test("another number is stored with it and reads back as that jersey", () => {
  const value = jerseyAvatarValue(kobe8.player);
  assert.equal(value, "jersey:12:Lakers:8");
  assert.equal(jerseyAvatarPlayer(value)?.number, 8);
  assert.equal(jerseyKey(value), "12-8");
});

test("his main jersey is stored and keyed as before", () => {
  const main = AVATAR_JERSEYS.find((j) => j.key === "12")!;
  assert.equal(jerseyAvatarValue(main.player), "jersey:12:Lakers");
  assert.equal(jerseyKey("jersey:12:Lakers"), "12");
  assert.equal(jerseyKey("jersey:12"), "12");
});

test("LeBron's #6 shows in Heat colors", () => {
  const p = jerseyAvatarPlayer("jersey:2:Heat:6")!;
  assert.deepEqual([p.number, p.teams[0]], [6, "Heat"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a number he didn't wear as an alternate reads as his main jersey", () => {
  const p = jerseyAvatarPlayer("jersey:12:Lakers:9")!;
  assert.equal(p.number, 24);
  assert.equal(jerseyKey("jersey:12:Lakers:9"), "12");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("only a real player's other number is an alternate key", () => {
  for (const key of ["12-9", "12", "abc", "12-", "-8", "999999-8"]) assert.equal(isAltJerseyKey(key), false, key);
  assert.equal(isAltJerseyKey("1-45"), true);
  assert.equal(jerseyKey("https://example.com/me.png"), null);
});
