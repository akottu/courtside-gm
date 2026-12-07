// The browser loads a player's games for achievements with only some columns (ACHIEVEMENT_GAME_COLUMNS,
// to keep Supabase egress down). A badge that reads a column left off that list would quietly see
// `undefined` and never unlock: these tests fail first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACHIEVEMENT_GAME_COLUMNS } from "@/data/gameRecords";
import { evaluateAchievements, type AchievementEvent } from "@/domain/progression/achievements";
import type { GameRecord } from "@/domain/gameRecord";
import { PLAYERS, seriesEvent } from "../../helpers/progression";

const LOADED = new Set(ACHIEVEMENT_GAME_COLUMNS.split(",").map((c) => c.trim()));
const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

/** Every column of a saved game, from the GameRecord interface. */
function gameColumns(): string[] {
  const body = /export interface GameRecord \{([\s\S]*?)\n\}/.exec(source("src/domain/gameRecord.ts"))?.[1];
  assert.ok(body, "GameRecord interface not found");
  return Array.from(body.matchAll(/^ {2}(\w+)\??:/gm), (m) => m[1]);
}

test("every game column the achievement rules name is one the browser loads", () => {
  const columns = gameColumns();
  assert.ok(columns.includes("played_at") && columns.includes("cpu_roster"), "GameRecord's columns weren't read");
  const rules = source("src/domain/progression/achievements.ts");
  const read = columns.filter((c) => new RegExp(`\\.${c}\\b|\\b${c}\\s*[,}:]`).test(rules));
  const missing = read.filter((c) => !LOADED.has(c));
  assert.deepEqual(missing, [], `achievements read ${missing.join(", ")}: add it to ACHIEVEMENT_GAME_COLUMNS`);
});

test("replaying a varied history reads no game column the browser doesn't load", () => {
  const roster = PLAYERS.slice(0, 5).map((p) => p.id);
  const at = (d: number) => `2026-11-${String(d).padStart(2, "0")}T12:00:00Z`;
  const sweep: [number, number][] = [
    [110, 100],
    [120, 95],
    [101, 100],
    [130, 99],
  ];
  const lost: [number, number][] = [
    [90, 100],
    [95, 100],
    [110, 100],
    [99, 100],
    [80, 100],
  ];
  const events: AchievementEvent[] = [
    seriesEvent(at(1), roster, sweep),
    seriesEvent(at(2), roster, lost),
    seriesEvent(at(3), roster, sweep, { mode: "pvp", opponent_name: "Rival" }),
    seriesEvent(at(4), roster, sweep, { challenge_week: "2026-W11-30", category: "modern-day" }),
    seriesEvent(at(5), roster, lost, { mode: "blacktop", cpu_avg_rating: 95 }),
    seriesEvent(at(6), roster, sweep, { mode: "gauntlet", user_final_rating: 91, cpu_final_rating: 85 }),
    { kind: "group", at: at(7), id: "g1", size: 8, place: 1, seed: 1 },
  ];
  // Every read of a game's own fields is recorded (the rules may hand a game to helpers anywhere).
  const columns = new Set(gameColumns());
  const reads = new Set<string>();
  const watched = events.map((e) =>
    e.kind === "game"
      ? {
          ...e,
          game: new Proxy(e.game, {
            get(target, key, receiver) {
              if (typeof key === "string" && columns.has(key)) reads.add(key);
              return Reflect.get(target, key, receiver);
            },
          }) as GameRecord,
        }
      : e,
  );
  const unlocked = evaluateAchievements(watched);
  assert.ok(unlocked.size > 0, "the history unlocked nothing, so the rules barely ran");
  const missing = Array.from(reads).filter((k) => !LOADED.has(k));
  assert.deepEqual(missing, [], `achievements read ${missing.join(", ")}: add it to ACHIEVEMENT_GAME_COLUMNS`);
});
