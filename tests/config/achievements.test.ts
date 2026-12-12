// Configuration: achievements agree with the players, name colors and rings they hand out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isKitKey } from "@/domain/progression/practiceKits";
import playersData from "@/content/players.json";
import { JERSEY_PLAYERS } from "@/domain/players/jerseyIndex.generated";
import { ACHIEVEMENTS, unlockedRewards } from "@/domain/progression/achievements";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import type { Player } from "@/domain/types";

test("no two achievements share an id", () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.deepEqual(
    ids.filter((id, i) => ids.indexOf(id) !== i),
    [],
  );
});

test("every reward is a real player's jersey, a real name color or a real ring", () => {
  // players.json, or a locker player who is only in the pools (JERSEY_PLAYERS).
  const playerIds = new Set([...(playersData as Player[]), ...JERSEY_PLAYERS].map((p) => p.id));
  for (const a of ACHIEVEMENTS) {
    const r = a.reward;
    if (r?.kind === "jersey") assert.ok(playerIds.has(r.playerId), a.id);
    if (r?.kind === "color") assert.ok(NAME_COLORS[r.id], a.id);
    if (r?.kind === "ring") assert.ok(RINGS[r.id], a.id);
  }
});

test("every name color and every ring is some achievement's reward, except the defaults everyone has", () => {
  const all = unlockedRewards(new Set(ACHIEVEMENTS.map((a) => a.id)));
  assert.deepEqual(
    Object.keys(NAME_COLORS).filter((id) => !all.colors.has(id) && !isKitKey(id)),
    [],
  );
  assert.deepEqual(
    Object.keys(RINGS).filter((id) => !all.rings.has(id) && !isKitKey(id)),
    [],
  );
});
