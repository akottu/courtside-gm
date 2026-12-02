// A bot's profile by account id (botOf, src/domain/pvp/bots.ts): the match
// server reads its drafting skill from it, falling back to All-Star when the
// seat isn't a bot. Sad path: n/a, a lookup with no refusal case.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTS, botOf } from "@/domain/pvp/bots";

// ── Happy ───────────────────────────────────────────────────────────

test("each bot's id gives that bot's own profile: its name and drafting skill", () => {
  for (const b of BOTS) assert.equal(botOf(b.id), b, b.name);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a person's id, a bot's name or an empty id gives no bot", () => {
  assert.equal(botOf("6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b"), undefined);
  assert.equal(botOf("treyd"), undefined);
  assert.equal(botOf(""), undefined);
});
