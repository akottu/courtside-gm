// What every AI GM's game is made of (src/domain/pvp/botPlay.ts): the bot's side of a draft (playBotDraft), the
// CPU level near its own (opponentFor), a series' score line, a side's strength, and the two saved rows.
import assert from "node:assert/strict";
import { test } from "node:test";
import { botCpuGameRow, botGameRow, opponentFor, playBotDraft, scoreLine, sideStrength } from "@/domain/pvp/botPlay";
import { createModeDraft, startNomination, type DraftState } from "@/domain/draft/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { STARTING_BUDGET } from "@/domain/types";

const BOT = "b0100000-0000-0000-0000-000000000003";
const POOL = "modern-day";

const fresh = (): DraftState => createModeDraft({ category: POOL, pool: drawPool(POOL), difficulty: "starter" });
const spent = (d: DraftState) => d.userRoster.reduce((s, e) => s + (e?.paid ?? 0), 0);
const drafted = (seed: string, start: () => DraftState = fresh) =>
  withSeed(seed, () => playBotDraft(start(), "all-star"));

// ── Happy ───────────────────────────────────────────────────────────

test("a bot drafts a whole roster against the CPU, within its budget", () => {
  for (const seed of ["bp-1", "bp-2", "bp-3"]) {
    const d = drafted(seed);
    assert.equal(d.phase, "done");
    assert.ok(d.userRoster.every(Boolean), `${seed}: every slot filled`);
    assert.ok(spent(d) <= STARTING_BUDGET, `${seed}: spent ${spent(d)}`);
  }
});

test("the CPU level near a bot's: one below, the same, or one above, by the roll", () => {
  assert.equal(opponentFor("starter", 0), "pro");
  assert.equal(opponentFor("starter", 0.5), "starter");
  assert.equal(opponentFor("starter", 0.99), "all-star");
});

test("a score line puts the winner's wins first, and a side's strength is its players plus chemistry", () => {
  assert.equal(scoreLine({ userWins: 4, cpuWins: 2 }), "4-2");
  assert.equal(scoreLine({ userWins: 1, cpuWins: 4 }), "4-1");
  const d = drafted("bp-strength");
  assert.equal(sideStrength(d, "cpuRoster"), teamStrength(d.cpuRoster) + chemistryBoost(d.cpuRoster, POOL));
});

test("a finished game saves as the bot's row: its rosters, strengths to two places, score and series", () => {
  const d = drafted("bp-row");
  const series = withSeed("bp-row", () => simulateSeries(d.userRoster, d.cpuRoster, POOL, "bp-row"));
  const row = botGameRow(BOT, "mystery", d, ["PG", "SG", "SF", "PF", "C"], 81.234, 79.9, "4-3", true, series);
  assert.equal(row.user_id, BOT);
  assert.equal(row.mode, "mystery");
  assert.equal(row.category, POOL);
  assert.equal(row.user_avg_rating, 81.23);
  assert.equal(row.cpu_avg_rating, 79.9);
  assert.equal(row.series_result, "4-3");
  assert.equal((row.user_roster as unknown[]).length, 5);
  assert.equal(row.series_log.length, series.games.length);
});

test("a CPU game saves as a Standard game, with the week when it's a Weekly Challenge", () => {
  const d = drafted("bp-cpu");
  const weekly = withSeed("bp-cpu", () => botCpuGameRow(BOT, d, "bot-board-bp", "2027-W01"));
  assert.equal(weekly.mode, "cpu");
  assert.equal(weekly.user_id, BOT);
  assert.equal(weekly.challenge_week, "2027-W01");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a Nomination draft, where the bot and the CPU take turns putting players up, still finishes", () => {
  const d = drafted("bp-nom", () => startNomination(fresh(), "user"));
  assert.equal(d.phase, "done");
  assert.ok(d.userRoster.every(Boolean));
});

test("the CPU level stays on the ladder at either end", () => {
  assert.equal(opponentFor("rookie", 0), "rookie");
  assert.equal(opponentFor("legend", 0.99), "legend");
});

test("a Standard game that isn't a Weekly Challenge saves no week", () => {
  const d = drafted("bp-cpu2");
  const game = withSeed("bp-cpu2", () => botCpuGameRow(BOT, d, "bot-std-bp", null));
  assert.equal("challenge_week" in game, false);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a draft with no players to bid on stops instead of looping", () => {
  const empty = createModeDraft({ category: POOL, pool: [], difficulty: "starter" });
  const d = playBotDraft(empty, "all-star");
  assert.ok(d.userRoster.every((e) => e === null));
});

test("an old level name (easy, medium, hard) reads as the level it became", () => {
  assert.equal(opponentFor("medium", 0.5), "starter");
  assert.equal(opponentFor("hard", 0.5), "superstar");
});
