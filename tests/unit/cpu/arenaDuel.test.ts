// One CPU-vs-CPU draft in an arena mode (duelDraft, src/domain/cpu/cpuArena.ts),
// as the bot games play the newer modes (src/domain/pvp/botModes.ts).
// No sad or invalid path: the bot server passes a known mode, two real levels
// and its own seed; nothing here comes from a player.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ARENA_MODES, duelDraft } from "@/domain/cpu/cpuArena";

test("in every arena mode a Starter-v-Pro draft finishes with both rosters full and nobody drafted twice", () => {
  for (const mode of ARENA_MODES) {
    const s = duelDraft(mode, "starter", "pro", `arena-done:${mode}`, "modern-day");
    assert.equal(s.phase, "done", mode);
    const entries = [...s.userRoster, ...s.cpuRoster];
    assert.ok(s.userRoster.length > 0 && s.userRoster.length === s.cpuRoster.length, mode);
    assert.ok(
      entries.every((e) => e !== null),
      `${mode}: an empty roster spot`,
    );
    const ids = entries.map((e) => e!.player.id);
    assert.equal(new Set(ids).size, ids.length, `${mode}: a player drafted twice`);
  }
});
