/**
 * Bot accounts playing the alternative modes for real: each bot drafts
 * against the mode's CPU through the same engine a person uses (its bids
 * come from the CPU bidding logic at the bot's own skill level), and the
 * series is simulated exactly as the mode's page does. The rows look like
 * any other saved game, so a bot's game opens as a full recap.
 *
 * Used by the nightly backfill cron (app/api/cron/backfill).
 */
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "./blacktop";
import { chemistryBoost } from "./chemistry";
import type { CpuDifficulty } from "./cpu";
import {
  cpuActionFor,
  createModeDraft,
  flipPerspective,
  pickSlotFromOptions,
  placeUserPick,
  rulesOf,
  settle,
  submitUserAction,
  cpuNominationFor,
  nominate,
  startNomination,
  type DraftState,
} from "./draft";
import { facilityFor, GM_BUDGET, GM_POOL_SIZE, GM_POSITION_LABELS, gmTeamStrength, simulateGmSeries } from "./fullGm";
import { historyOf, serializeModeRoster, seriesLogOf, type GameMode } from "./modeSave";
import { drawPool, getPool } from "./pools";
import { pickRandomPool } from "./randomPool";
import { random, setSeed } from "./rng";
import { simulateSeries, teamStrength } from "./simulation";
import type { Player } from "./types";

/** The modes bots play, one game per mode per night. */
export const BOT_MODES = [
  "deficit",
  "mystery",
  "blacktop",
  "full-gm",
  "nomination",
  "sunk-cost",
  "gauntlet",
  "playoff-run",
] as const;
export type BotMode = (typeof BOT_MODES)[number];

/** Gauntlet ladder, as on app/gauntlet: five rounds per tier, Legend forever. */
const GAUNTLET_TIERS: CpuDifficulty[] = ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"];
const gauntletTier = (round: number): CpuDifficulty =>
  GAUNTLET_TIERS[Math.min(Math.floor((round - 1) / 5), GAUNTLET_TIERS.length - 1)];

/**
 * Runs a whole draft with the bot in the user's seat: its bid is what the CPU
 * logic would bid from that side at the bot's skill, and it takes the
 * least-penalty slot whenever it gets to choose.
 */
export function playBotDraft(start: DraftState, botSkill: CpuDifficulty): DraftState {
  let s = start;
  for (let guard = 0; guard < 2000; guard++) {
    s = settle(s);
    if (s.phase === "done") break;
    if (s.phase === "nominating" && s.nomination) {
      // Nomination: the bot picks from its side; the CPU from its own.
      const pick = s.nomination.next === "user" ? cpuNominationFor(flipPerspective(s), botSkill) : cpuNominationFor(s);
      if (!pick) break;
      s = nominate(s, s.nomination.next, pick.id);
    } else if (s.phase === "bidding") {
      s = submitUserAction(s, cpuActionFor(flipPerspective(s), botSkill));
    } else if (s.phase === "placing" && s.pendingEntry && s.placementOptions) {
      s = placeUserPick(s, pickSlotFromOptions(s.pendingEntry.player.positions, s.placementOptions, rulesOf(s)));
    } else break;
  }
  return s;
}

const shuffled = (players: Player[], stream: string) => [...players].sort(() => random(stream) - 0.5);
const scoreLine = (s: { userWins: number; cpuWins: number }) =>
  `${Math.max(s.userWins, s.cpuWins)}-${Math.min(s.userWins, s.cpuWins)}`;
const standardStrength = (d: DraftState, side: "userRoster" | "cpuRoster") =>
  teamStrength(d[side]) + chemistryBoost(d[side], d.category);

export interface BotGameRow {
  user_id: string;
  mode: GameMode;
  category: string;
  user_roster: unknown;
  cpu_roster: unknown;
  user_avg_rating: number;
  cpu_avg_rating: number;
  series_result: string;
  user_won: boolean;
  draft_history: unknown[];
  series_log: unknown[];
  recap_text: null;
  recap_source: null;
  start_budget?: number;
  played_at?: string;
}

function row(
  botId: string,
  mode: GameMode,
  d: DraftState,
  labels: string[],
  userStrength: number,
  cpuStrength: number,
  seriesResult: string,
  won: boolean,
  series: Parameters<typeof seriesLogOf>[0],
): BotGameRow {
  return {
    user_id: botId,
    mode,
    category: d.category,
    user_roster: serializeModeRoster(d.userRoster, labels),
    cpu_roster: serializeModeRoster(d.cpuRoster, labels),
    user_avg_rating: Number(userStrength.toFixed(2)),
    cpu_avg_rating: Number(cpuStrength.toFixed(2)),
    series_result: seriesResult,
    user_won: won,
    draft_history: historyOf(d.history),
    series_log: seriesLogOf(series),
    recap_text: null,
    recap_source: null,
  };
}

/**
 * One finished game of `mode` for a bot. `gauntletRound` is the bot's next
 * Gauntlet round (its current streak + 1). Returns null if no pool fits.
 */
export function playBotGame(
  mode: BotMode,
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  gauntletRound = 1,
): BotGameRow | null {
  setSeed(seed);

  if (mode === "blacktop") {
    const poolId = pickRandomPool(BLACKTOP_POOL_SIZE);
    const pool = shuffled(getPool(poolId), "bt-shuffle").slice(0, BLACKTOP_POOL_SIZE);
    if (pool.length < BLACKTOP_POOL_SIZE) return null;
    const d = playBotDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: "starter",
        rules: "blacktop",
        userBudget: BLACKTOP_BUDGET,
        cpuBudget: BLACKTOP_BUDGET,
      }),
      botSkill,
    );
    const series = simulateBlacktopSeries(d.userRoster, d.cpuRoster, d.category, `bot-bt-${seed}`);
    const labels = rulesOf(d).slotLabels.map((p) => BLACKTOP_POSITION_LABELS[p] ?? p);
    const won = series.winner === "user";
    return row(
      botId,
      mode,
      d,
      labels,
      blacktopTeamStrength(d.userRoster, d.category),
      blacktopTeamStrength(d.cpuRoster, d.category),
      "1-0",
      won,
      series,
    );
  }

  if (mode === "full-gm") {
    const poolId = pickRandomPool(GM_POOL_SIZE);
    const pool = shuffled(getPool(poolId), "gm-shuffle").slice(0, GM_POOL_SIZE);
    if (pool.length < GM_POOL_SIZE) return null;
    const d = playBotDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: "all-star",
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      }),
      botSkill,
    );
    const series = simulateGmSeries(d.userRoster, d.cpuRoster, `bot-gm-${seed}`, d.category, {
      user: d.userBudget,
      cpu: d.cpuBudget,
    });
    const labels = rulesOf(d).slotLabels.map((p) => GM_POSITION_LABELS[p] ?? p);
    const userStrength = gmTeamStrength(d.userRoster, d.category) + facilityFor(d.userBudget).bonus;
    const cpuStrength = gmTeamStrength(d.cpuRoster, d.category) + facilityFor(d.cpuBudget).bonus;
    return row(botId, mode, d, labels, userStrength, cpuStrength, scoreLine(series), series.winner === "user", series);
  }

  // The rest are standard 5-man drafts.
  const poolId = pickRandomPool();
  const sunk = mode === "sunk-cost";
  const startBudget = mode === "deficit" ? 10 + Math.floor(random("deficit-budget") * 11) : sunk ? 50 : undefined;
  const cpuDifficulty: CpuDifficulty =
    mode === "gauntlet" ? gauntletTier(gauntletRound) : mode === "playoff-run" ? "all-star" : "starter";
  const created = createModeDraft({
    category: poolId,
    pool: drawPool(poolId),
    difficulty: cpuDifficulty,
    userBudget: startBudget,
    cpuBudget: sunk ? 50 : 25,
    ...(sunk ? { economyBudget: 50 } : {}),
  });
  const fresh = sunk ? { ...created, allPay: true } : created;
  const d = playBotDraft(
    mode === "nomination" ? startNomination(fresh, random("nominate-first") < 0.5 ? "user" : "cpu") : fresh,
    botSkill,
  );
  const labels = [...rulesOf(d).slotLabels];
  const userStrength = standardStrength(d, "userRoster");
  const cpuStrength = standardStrength(d, "cpuRoster");

  if (mode === "playoff-run") {
    // Three rounds, out at the first series lost.
    let roundsWon = 0;
    let series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-po-0-${seed}`);
    while (series.winner === "user" && roundsWon < 2) {
      roundsWon++;
      series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-po-${roundsWon}-${seed}`);
    }
    const champion = series.winner === "user";
    if (champion) roundsWon = 3;
    return row(botId, mode, d, labels, userStrength, cpuStrength, `${roundsWon}-${champion ? 0 : 1}`, champion, series);
  }

  const series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-${mode}-${seed}`);
  const game = row(
    botId,
    mode,
    d,
    labels,
    userStrength,
    cpuStrength,
    scoreLine(series),
    series.winner === "user",
    series,
  );
  if (startBudget !== undefined) game.start_budget = startBudget;
  return game;
}
