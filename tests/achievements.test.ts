import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import {
  ACHIEVEMENT_COUNT,
  ACHIEVEMENTS,
  evaluateAchievements,
  unlockedRewards,
  type AchievementEvent,
} from "@/domain/progression/achievements";
import { NAME_COLORS, RINGS, buildStyle, parseStyle } from "@/domain/progression/cosmetics";
import type { GameRecord } from "@/domain/gameRecord";
import type { Player } from "@/domain/types";

const P = playersData as Player[];
const POS = ["PG", "SG", "SF", "PF", "C"];

function game(
  id: string,
  at: string,
  ids: number[],
  scores: [number, number][],
  extra: Partial<GameRecord> = {},
): AchievementEvent {
  const roster = ids.map((pid, i) => {
    const p = P.find((x) => x.id === pid)!;
    return {
      player_id: pid,
      name: p.name,
      rating: p.rating,
      position_assigned: POS[i],
      bid_amount: 5,
      effective_rating: p.rating,
      team: p.teams[0],
      number: p.number,
    };
  });
  const wins = scores.filter(([a, b]) => a > b).length;
  const g = {
    id,
    user_id: "u",
    category: "hall-of-fame",
    user_roster: roster,
    cpu_roster: [],
    user_avg_rating: 90,
    cpu_avg_rating: 88,
    series_result: `${Math.max(wins, scores.length - wins)}-${Math.min(wins, scores.length - wins)}`,
    user_won: wins === 4,
    draft_history: [],
    series_log: scores.map(([a, b], i) => ({
      game: i + 1,
      user_score: a,
      cpu_score: b,
      user_win: a > b,
      user_home_court: true,
    })),
    recap_text: null,
    recap_source: null,
    played_at: at,
    ...extra,
  } as GameRecord;
  return { kind: "game", at, game: g };
}

test("every achievement has a unique id and a valid reward", () => {
  assert.equal(ACHIEVEMENT_COUNT, ACHIEVEMENTS.length);
  assert.ok(ACHIEVEMENT_COUNT >= 250, "the set only grows");
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENT_COUNT);
  const ids = new Set(P.map((p) => p.id));
  for (const a of ACHIEVEMENTS) {
    const r = a.reward;
    if (!r) continue;
    if (r.kind === "jersey") assert.ok(ids.has(r.playerId), a.id);
    if (r.kind === "color") assert.ok(NAME_COLORS[r.id], a.id);
    if (r.kind === "ring") assert.ok(RINGS[r.id], a.id);
  }
  // Every jersey, color and ring can be earned.
  const all = unlockedRewards(new Set(ACHIEVEMENTS.map((a) => a.id)));
  assert.ok(all.jerseys.size >= 99, "jersey rewards only grow");
  assert.equal(all.colors.size, Object.keys(NAME_COLORS).length);
  assert.equal(all.rings.size, Object.keys(RINGS).length);
});

test("replaying games unlocks the right achievements at the right moment", () => {
  const legends = [...P]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5)
    .map((p) => p.id);
  const sweep = game("g1", "2026-11-01T00:00:00Z", legends, [
    [110, 100],
    [120, 95],
    [101, 100],
    [130, 99],
  ]);
  const loss = game("g2", "2026-11-02T00:00:00Z", legends, [
    [90, 100],
    [95, 100],
    [99, 100],
    [80, 100],
  ]);
  const comeback = game("g3", "2026-11-03T00:00:00Z", legends, [
    [90, 100],
    [95, 100],
    [110, 100],
    [111, 100],
    [112, 100],
    [113, 100],
  ]);
  const u = evaluateAchievements([comeback, loss, sweep]); // order shouldn't matter
  assert.equal(u.get("played-1"), sweep.at);
  assert.equal(u.get("won-1"), sweep.at);
  assert.equal(u.get("sweep"), sweep.at);
  assert.equal(u.get("swept"), loss.at);
  assert.equal(u.get("down-0-2"), comeback.at);
  assert.equal(u.get("by-one"), sweep.at);
  assert.equal(u.get(`legend-${legends[0]}`), sweep.at);
  assert.ok(!u.has("down-1-3"));
  assert.ok(!u.has("streak-3"));
});

test("styles round-trip, and old plain avatar values still read", () => {
  assert.deepEqual(parseStyle("jersey:23"), { avatar: "jersey:23" });
  assert.deepEqual(parseStyle(null), { avatar: null });
  const s = { avatar: "jersey:1", color: "LAL", ring: "gold", title: "sweep" };
  assert.deepEqual(parseStyle(buildStyle(s)), s);
  assert.equal(buildStyle({ avatar: "none" }), "none");
});
