/** isFiller: whether a leaderboard row belongs to a filler (bot) account. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_IDS } from "@/domain/pvp/bots";
import { isFiller } from "@/domain/pvp/fillers";
import { randomUUID } from "node:crypto";

test("every bot account is a filler", () => {
  for (const id of BOT_IDS) assert.ok(isFiller(id), id);
});

test("a person's account is not a filler", () => {
  assert.equal(isFiller(randomUUID()), false);
});

test("an empty id is not a filler", () => {
  assert.equal(isFiller(""), false);
});
