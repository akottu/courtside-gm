// Replaying achievements a piece at a time (stepAchievements), with the running totals saved as JSON
// between pieces, as the bot pass does (src/server/achievementsServer): the same unlocks as one replay
// of everything, nothing unlocked twice, and the "Unlock N achievements" ones counted.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateAchievements,
  mergeUnlocks,
  newProgress,
  progressFromJson,
  stepAchievements,
  totalsToJson,
  type AchievementEvent,
} from "@/domain/progression/achievements";
import { PLAYERS, seriesEvent } from "../../helpers/progression";

const WIN: [number, number][] = [
  [110, 100],
  [120, 95],
  [90, 100],
  [101, 100],
  [130, 99],
];
const LOSS: [number, number][] = [
  [90, 100],
  [95, 100],
  [99, 100],
  [80, 100],
];

/** 60 series over 60 days with different rosters, wins and losses, a challenge week and a group finish. */
function history(): AchievementEvent[] {
  const events: AchievementEvent[] = [];
  for (let i = 0; i < 60; i++) {
    const at = new Date(Date.UTC(2026, 9, 1 + i)).toISOString();
    const roster = PLAYERS.slice((i * 5) % 400, ((i * 5) % 400) + 5).map((p) => p.id);
    const extra = i === 10 ? { challenge_week: "2026-W42" } : i % 7 === 0 ? { cpu_tier: "legend" } : {};
    events.push(seriesEvent(at, roster, i % 4 === 3 ? LOSS : WIN, extra));
  }
  events.push({
    kind: "group",
    at: new Date(Date.UTC(2026, 9, 20, 12)).toISOString(),
    id: "g1",
    size: 4,
    place: 1,
    seed: 2,
  });
  return events;
}

/** The saved form, as achievement_progress and achievement_unlocks hold it. */
const roundTrip = (p: ReturnType<typeof newProgress>) =>
  progressFromJson(JSON.parse(JSON.stringify(totalsToJson(p.totals))), Array.from(p.unlocked), p.lastAt);

test("replayed in pieces, saved as JSON between them, the unlocks and their times match one replay of everything", () => {
  // In time order, as the server reads them (each pass: what happened since the last one).
  const events = history().sort((a, b) => a.at.localeCompare(b.at));
  const once = evaluateAchievements(events);
  assert.ok(once.size > 20, "the history unlocks plenty");
  assert.ok(once.has("group-win"), "the group finish is in there");

  let progress = newProgress();
  const freshAll: string[] = [];
  for (let i = 0; i < events.length; i += 7) {
    freshAll.push(...stepAchievements(progress, events.slice(i, i + 7)));
    progress = roundTrip(progress);
  }
  assert.deepEqual(new Map(progress.unlocked), once);
  assert.equal(freshAll.length, once.size, "each unlock reported once, by the piece that unlocked it");
  assert.equal(new Set(freshAll).size, freshAll.length);
});

test("events already replayed (at or before the newest one) are skipped, so a repeat unlocks nothing", () => {
  const events = history();
  const progress = newProgress();
  stepAchievements(progress, events);
  const before = progress.totals.played;
  assert.deepEqual(stepAchievements(progress, events), []);
  assert.equal(progress.totals.played, before, "nothing counted twice");
});

test("'Unlock 100 achievements' unlocks with the event that brings the count to 100", () => {
  const progress = newProgress();
  // 99 made-up unlocks already, then one real series that unlocks more.
  for (let i = 0; i < 99; i++) progress.unlocked.set(`made-up-${i}`, "2026-01-01T00:00:00.000Z");
  const at = "2026-10-05T00:00:00.000Z";
  const fresh = stepAchievements(progress, [
    seriesEvent(
      at,
      PLAYERS.slice(0, 5).map((p) => p.id),
      WIN,
    ),
  ]);
  assert.ok(fresh.includes("hundred-achievements"));
  assert.equal(progress.unlocked.get("hundred-achievements"), at);
  assert.ok(!fresh.includes("two-fifty-achievements"));
});

test("unlocks saved by the server and worked out in the browser are merged; the earlier time wins", () => {
  const saved = new Map([
    ["a", "2026-01-01T00:00:00.000Z"],
    ["b", "2026-03-01T00:00:00.000Z"],
  ]);
  const computed = new Map([
    ["b", "2026-02-01T00:00:00.000Z"],
    ["c", "2026-04-01T00:00:00.000Z"],
  ]);
  assert.deepEqual(
    mergeUnlocks(saved, computed),
    new Map([
      ["a", "2026-01-01T00:00:00.000Z"],
      ["b", "2026-02-01T00:00:00.000Z"],
      ["c", "2026-04-01T00:00:00.000Z"],
    ]),
  );
});
