// Whether an id can be a row id (isUuid, src/domain/ids.ts): the server refuses any
// other match or group id as "Bad match id." before the database sees it, and the
// match, group and saved-game pages show not found for it.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { isUuid } from "@/domain/ids";

// ── Happy ────────────────────────────────────────────────────────────

test("a UUID, in either case, is an id", () => {
  const id = randomUUID();
  assert.equal(isUuid(id), true);
  assert.equal(isUuid(id.toUpperCase()), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a UUID cut short by one character, or with one extra, isn't", () => {
  const id = randomUUID();
  assert.equal(isUuid(id.slice(0, -1)), false);
  assert.equal(isUuid(`${id}0`), false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("words, an empty id, a UUID with spaces around it and non-text aren't", () => {
  for (const id of ["abc", "not-a-uuid", "", ` ${randomUUID()} `, null, undefined, 42, {}]) {
    assert.equal(isUuid(id), false, JSON.stringify(id));
  }
});
