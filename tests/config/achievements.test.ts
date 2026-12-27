// Configuration: achievements agree with the jerseys they hand out (name colors, rings, banners and courts are all
// just bought).
import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { JERSEY_PLAYERS } from "@/domain/players/jerseyIndex.generated";
import { ACHIEVEMENTS, unlockedRewards } from "@/domain/progression/achievements";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { COURTS } from "@/domain/progression/courtStyles";
import { BANNERS } from "@/domain/progression/bannerStyles";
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
  const tables = { color: NAME_COLORS, ring: RINGS, court: COURTS, header: BANNERS };
  for (const a of ACHIEVEMENTS)
    for (const r of a.rewards ?? []) {
      if (r.kind === "jersey") assert.ok(playerIds.has(r.playerId), a.id);
      else assert.ok(Object.prototype.hasOwnProperty.call(tables[r.kind], r.id), `${a.id}: ${r.kind} ${r.id}`);
    }
});

test("no achievement hands out a name color, ring, court or banner: only jerseys are earned", () => {
  const all = unlockedRewards(new Set(ACHIEVEMENTS.map((a) => a.id)));
  assert.deepEqual(
    [Array.from(all.colors), Array.from(all.rings), Array.from(all.courts), Array.from(all.headers)],
    [[], [], [], []],
  );
});

test("every achievement has a name of its own", () => {
  const names = ACHIEVEMENTS.map((a) => a.name.toLowerCase());
  assert.deepEqual(
    names.filter((n, i) => names.indexOf(n) !== i),
    [],
  );
});

test("no two looks of one kind share a name, and no achievement shares a look's name", () => {
  const owners = new Map<string, string[]>();
  const add = (label: string, who: string) =>
    owners.set(label.toLowerCase(), [...(owners.get(label.toLowerCase()) ?? []), who]);
  for (const [k, v] of Object.entries(NAME_COLORS)) add(v.label, `color:${k}`);
  for (const [k, v] of Object.entries(RINGS)) add(v.label, `ring:${k}`);
  for (const [k, v] of Object.entries(COURTS)) add(v.label, `court:${k}`);
  for (const [k, v] of Object.entries(BANNERS)) add(v.label, `header:${k}`);
  for (const a of ACHIEVEMENTS) add(a.name, `achievement:${a.id}`);
  const clashes = Array.from(owners).filter(
    ([, who]) =>
      new Set(who.map((w) => w.split(":")[0])).size < who.length ||
      (who.length > 1 && who.some((w) => w.startsWith("achievement:"))),
  );
  assert.deepEqual(clashes, []);
});
