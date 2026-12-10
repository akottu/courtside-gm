/**
 * Every mode on New game shows one icon everywhere: the home page's cards
 * (Play again, Your move, the poll), ratings and the CPU page read MODE_INFO
 * (src/components/home/modeInfo), which must agree with the catalog's emoji
 * (src/domain/modes/catalog, shown through src/components/ui/emojiIcons).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_INFO, modeInfo } from "@/components/home/modeInfo";
import { iconForEmoji } from "@/components/ui/emojiIcons";
import { MODE_CATALOG } from "@/domain/modes/catalog";

const infoId = (id: string) => (id === "group-gauntlet" ? "cut" : id);

test("every catalog mode has a MODE_INFO entry with the catalog's icon", () => {
  for (const m of MODE_CATALOG) {
    const info = MODE_INFO[infoId(m.id)];
    assert.ok(info, `${m.id} has no MODE_INFO entry`);
    assert.equal(info.icon, iconForEmoji(m.emoji), m.id);
  }
});

test("Mystery is the magnifying glass on every card, and Cinderella and Survivor aren't shown as Standard", () => {
  assert.equal(modeInfo("mystery").icon, "search");
  assert.notEqual(modeInfo("cinderella").name, "Standard");
  assert.notEqual(modeInfo("survivor").name, "Standard");
});
