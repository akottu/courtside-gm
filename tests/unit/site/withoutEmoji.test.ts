/**
 * Action: notification text loses its emoji (src/domain/site/plainText withoutEmoji): a theme's emoji in a title,
 * flags, joined and skin-toned emoji, keycaps; the spaces and punctuation around them stay tidy.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { withoutEmoji } from "@/domain/site/plainText";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a theme's emoji comes out of a Daily Draft title, leaving one space", () => {
  assert.equal(withoutEmoji("Today's Daily Draft: 🏀 Team USA"), "Today's Daily Draft: Team USA");
});

test("joined, skin-toned, flag and keycap emoji all come out whole", () => {
  assert.equal(withoutEmoji("Family 👨‍👩‍👧 wave 👋🏽 flag 🇺🇸 one 1️⃣ done"), "Family wave flag one 1 done");
});

test("an emoji just before punctuation doesn't leave a space before it", () => {
  assert.equal(withoutEmoji("Triple digits 🔥!"), "Triple digits!");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("text without emoji is unchanged, ©, ® and ™ included", () => {
  const plain = "1st in yesterday's Daily Draft: +1000 coins · NBA 2K™ ©";
  assert.equal(withoutEmoji(plain), plain);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("only emoji, or nothing, gives an empty string", () => {
  assert.equal(withoutEmoji("🏆🔥"), "");
  assert.equal(withoutEmoji(""), "");
});
