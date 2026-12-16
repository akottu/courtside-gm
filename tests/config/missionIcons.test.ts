/**
 * Every mission shows a symbol, never an emoji: its emoji (kept for text that leaves the app) has a Material Symbol
 * in src/components/ui/emojiIcons, which the missions card draws (EmojiIcon), and that symbol is in the icon set.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { iconForEmoji } from "@/components/ui/emojiIcons";
import { ICON_PATHS } from "@/components/ui/iconPaths";
import { allMissions } from "@/domain/progression/missions";

test("every daily, weekly and monthly mission's emoji is drawn as a symbol", () => {
  const missing = allMissions().filter((m) => {
    const icon = iconForEmoji(m.emoji);
    return icon === null || !(icon in ICON_PATHS);
  });
  assert.deepEqual(
    missing.map((m) => `${m.name} ${m.emoji}`),
    [],
  );
});

test("Jack of All Trades is a hand of cards, not the joker emoji", () => {
  const jack = allMissions().find((m) => m.name === "Jack of All Trades")!;
  assert.equal(iconForEmoji(jack.emoji), "playing_cards");
});
