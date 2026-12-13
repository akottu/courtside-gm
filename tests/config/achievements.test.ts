// Configuration: achievements agree with the players, name colors and rings they hand out.
import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { JERSEY_PLAYERS } from "@/domain/players/jerseyIndex.generated";
import { achievementById, ACHIEVEMENTS, PREMIUM_UNLOCKS, unlockedRewards } from "@/domain/progression/achievements";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { COURTS, HEADERS, PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";
import type { Player } from "@/domain/types";

test("no two achievements share an id", () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.deepEqual(
    ids.filter((id, i) => ids.indexOf(id) !== i),
    [],
  );
});

test("every reward is a real player's jersey or a real name color, ring, court or banner", () => {
  // players.json, or a locker player who is only in the pools (JERSEY_PLAYERS).
  const playerIds = new Set([...(playersData as Player[]), ...JERSEY_PLAYERS].map((p) => p.id));
  const tables = { color: NAME_COLORS, ring: RINGS, court: COURTS, header: HEADERS };
  for (const a of ACHIEVEMENTS)
    for (const r of a.rewards ?? []) {
      if (r.kind === "jersey") assert.ok(playerIds.has(r.playerId), a.id);
      else assert.ok(Object.prototype.hasOwnProperty.call(tables[r.kind], r.id), `${a.id}: ${r.kind} ${r.id}`);
    }
});

test("every Premium item is some achievement's reward, and nothing else is", () => {
  const all = unlockedRewards(new Set(ACHIEVEMENTS.map((a) => a.id)));
  const earned = { color: all.colors, ring: all.rings, court: all.courts, header: all.headers };
  for (const slot of ["color", "ring", "court", "header"] as const)
    assert.deepEqual(Array.from(earned[slot]).sort(), [...PREMIUM_ITEMS[slot]].sort(), slot);
});

test("PREMIUM_UNLOCKS and the Premium shelf list the same items in the same order, each achievement easier than the next", () => {
  for (const slot of ["color", "ring", "court", "header"] as const)
    assert.deepEqual(
      PREMIUM_UNLOCKS.filter(([, r]) => r.kind === slot).map(([, r]) => (r as { id: string }).id),
      [...PREMIUM_ITEMS[slot]],
      slot,
    );
});

test("an achievement that unlocks two items says so in one line", () => {
  assert.match(achievementById.get("won-1000")!.description, /Unlocks the Dynasty ring and the Dynasty name color\.$/);
  assert.match(
    achievementById.get("won-500")!.description,
    /Unlocks the Championship gold name color and The Finals court\.$/,
  );
});
