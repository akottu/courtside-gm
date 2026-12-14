// Configuration: achievements agree with the players, name colors and rings they hand out.
import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { JERSEY_PLAYERS } from "@/domain/players/jerseyIndex.generated";
import { achievementById, ACHIEVEMENTS, PREMIUM_UNLOCKS, unlockedRewards } from "@/domain/progression/achievements";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { COURTS, HEADERS, PREMIUM_ITEMS, PREMIUM_SETS, setItem } from "@/domain/progression/premiumCosmetics";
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

test("an achievement that unlocks a Premium set says so in one line", () => {
  assert.match(
    achievementById.get("won-1000")!.description,
    /Unlocks the Championship Gold name color, the Championship Gold ring, the Championship Gold banner and the Championship Gold court\.$/,
  );
  assert.match(achievementById.get("won-750")!.description, /Unlocks The Finals court\.$/);
});

test("every achievement has a name of its own", () => {
  const names = ACHIEVEMENTS.map((a) => a.name.toLowerCase());
  assert.deepEqual(
    names.filter((n, i) => names.indexOf(n) !== i),
    [],
  );
});

test("each Premium set is one achievement for a name color, ring, banner and court all named for it", () => {
  for (const set of PREMIUM_SETS) {
    const unlocks = PREMIUM_UNLOCKS.filter(([id]) => id === set.achievement);
    assert.deepEqual(
      unlocks.map(([, r]) => r.kind),
      ["color", "ring", "header", "court"],
      set.label,
    );
    assert.deepEqual(
      [NAME_COLORS[set.color].label, RINGS[set.ring].label, HEADERS[setItem(set)].label, COURTS[setItem(set)].label],
      [set.label, set.label, set.label, set.label],
    );
  }
  assert.equal(new Set(PREMIUM_SETS.map((s) => s.achievement)).size, PREMIUM_SETS.length, "one set each");
});

test("no two looks share a name unless they're one set, one color family, one team or one practice kit", () => {
  const owners = new Map<string, string[]>();
  const add = (label: string, who: string) =>
    owners.set(label.toLowerCase(), [...(owners.get(label.toLowerCase()) ?? []), who]);
  for (const [k, v] of Object.entries(NAME_COLORS)) add(v.label, `color:${k}`);
  for (const [k, v] of Object.entries(RINGS)) add(v.label, `ring:${k}`);
  for (const [k, v] of Object.entries(COURTS)) add(v.label, `court:${k}`);
  for (const [k, v] of Object.entries(HEADERS)) add(v.label, `header:${k}`);
  for (const a of ACHIEVEMENTS) add(a.name, `achievement:${a.id}`);
  const sets = new Set(PREMIUM_SETS.map((s) => s.label.toLowerCase()));
  const clashes = Array.from(owners).filter(
    ([label, who]) =>
      new Set(who.map((w) => w.split(":")[0])).size < who.length ||
      (who.length > 1 && !sets.has(label) && who.some((w) => w.startsWith("achievement:"))),
  );
  assert.deepEqual(clashes, []);
});
