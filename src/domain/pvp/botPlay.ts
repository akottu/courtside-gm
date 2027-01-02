/**
 * What every AI GM's game is made of: the bot's side of a draft (its bids are the CPU bidding logic's at the
 * bot's own skill), the row a finished game is saved as, the CPU level it meets, and the two games that aren't a
 * mode's: a rated Standard game and a Survivor run. Each mode's own game is in botModes.ts. The server saves and
 * rates what these return (src/server/botGames.ts).
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import { CPU_TIER_IDS, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "@/domain/cpu/cpu";
import { brainHints } from "@/domain/cpu/cpuBrain";
import { isMysteryDraft, withHints } from "@/domain/cpu/mysteryBrain";
import {
  cpuActionFor,
  cpuNominationFor,
  createDraft,
  createModeDraft,
  flipPerspective,
  nominate,
  pickSlotFromOptions,
  placeUserPick,
  rulesOf,
  settle,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import { buildGameRecord, type NewGameRecord } from "@/domain/gameRecord";
import { historyOf, serializeModeRoster, seriesLogOf, type GameMode } from "@/domain/modes/modeRecord";
import {
  replacementChoices,
  retiringSlot,
  signReplacement,
  survivorFreeAgents,
  survivorLevel,
  survivorOpponent,
  survivorStrength,
  survivorTarget,
  SURVIVOR_MIN_POOL,
} from "@/domain/modes/survivor";
import { drawPool, getPool } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { withSeed } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";

/** Most rounds one Survivor run of an AI GM's goes (each is a saved game; a person's run has no end). */
export const BOT_SURVIVOR_MAX_ROUNDS = 6;

/** Which pools a bot may draft from: the ones it owns (unlocked and bought), as for a person. */
export type PoolCheck = (poolId: string) => boolean;
const everyPool: PoolCheck = () => true;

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
      // Mystery: the bot buys its own hints first, as a person would.
      if (isMysteryDraft(s)) {
        const mine = flipPerspective(s);
        s = flipPerspective(withHints(mine, "cpu", brainHints(mine, botSkill)));
      }
      s = submitUserAction(s, cpuActionFor(flipPerspective(s), botSkill));
    } else if (s.phase === "placing" && s.pendingEntry && s.placementOptions) {
      s = placeUserPick(s, pickSlotFromOptions(s.pendingEntry.player.positions, s.placementOptions, rulesOf(s)));
    } else break;
  }
  return s;
}

/** A series' score as saved: the winner's wins first ("4-2"). */
export const scoreLine = (s: { userWins: number; cpuWins: number }) =>
  `${Math.max(s.userWins, s.cpuWins)}-${Math.min(s.userWins, s.cpuWins)}`;

/** A side's Standard team strength: its players plus their chemistry. */
export const sideStrength = (d: DraftState, side: "userRoster" | "cpuRoster") =>
  teamStrength(d[side]) + chemistryBoost(d[side], d.category);

/** A bot's finished mode game, as saved to `games`. */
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

/** A bot's rated Standard game (or Daily Draft, Weekly Challenge), as saved to `games`. */
export type BotCpuGameRow = NewGameRecord & { mode: "cpu"; played_at?: string };

/** The saved row of a finished mode game. */
export function botGameRow(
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

/** A finished Standard-style draft (a CPU game, a board's) and its best-of-7, as a saved CPU game. */
export function botCpuGameRow(botId: string, d: DraftState, seriesStream: string, challengeWeek: string | null) {
  const series = simulateSeries(d.userRoster, d.cpuRoster, d.category, seriesStream);
  return {
    ...buildGameRecord({
      userId: botId,
      category: d.category,
      userRoster: d.userRoster,
      cpuRoster: d.cpuRoster,
      history: d.history,
      series,
      recapText: "",
      recapSource: "template",
      challengeWeek,
    }),
    mode: "cpu" as const,
  };
}

/**
 * A bot's rated Standard game against a CPU level: a random pool's draw, the
 * same draft a person gets on the Play page, saved as a Standard game.
 * Returns null if the pool came up empty.
 */
export function playBotStandardGame(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  opponent: CpuDifficulty,
  canPlay: PoolCheck = everyPool,
): BotCpuGameRow | null {
  const poolId = pickRandomPool(MIN_RANDOM_POOL, canPlay);
  return withSeed(seed, () => {
    const start = createDraft(poolId, getPool(poolId));
    start.difficulty = opponent;
    const d = playBotDraft(start, botSkill);
    if (d.phase !== "done") return null;
    return botCpuGameRow(botId, d, `bot-std-${seed}`, null);
  });
}

/** A CPU level near the bot's own: one below, the same, or one above. */
export function opponentFor(botSkill: CpuDifficulty, roll: number): CpuTier {
  const i = CPU_TIER_IDS.indexOf(normalizeDifficulty(botSkill) as CpuTier);
  const j = Math.max(0, Math.min(CPU_TIER_IDS.length - 1, i + Math.floor(roll * 3) - 1));
  return CPU_TIER_IDS[j];
}

/** One round of a bot's run: the CPU level it was rated against and the game saved. */
export interface BotRunRound {
  round: number;
  level: CpuTier;
  game: BotGameRow;
}

/**
 * A bot's Survivor run, start to finish: the draft against a Starter, then
 * round after round against a fresh CPU team from its pool, its best player
 * retiring after each win for the best free agent left, until a series is
 * lost (or BOT_SURVIVOR_MAX_ROUNDS). Each round is a game, as a person's is.
 * Returns null if no pool fits.
 */
export function playBotSurvivorRun(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  canPlay: PoolCheck = everyPool,
): BotRunRound[] | null {
  return withSeed(seed, () => {
    const poolId = pickRandomPool(SURVIVOR_MIN_POOL, canPlay);
    const pool = drawPool(poolId);
    const d = playBotDraft(createModeDraft({ category: poolId, pool, difficulty: survivorLevel(1) }), botSkill);
    if (d.phase !== "done") return null;
    const labels = [...rulesOf(d).slotLabels];
    const freeAgents = survivorFreeAgents(poolId, pool);
    const taken = new Set(d.userRoster.flatMap((e) => (e ? [e.player.id] : [])));
    const rounds: BotRunRound[] = [];
    let yours: Roster = d.userRoster;
    let theirs: Roster = d.cpuRoster;
    for (let round = 1; round <= BOT_SURVIVOR_MAX_ROUNDS; round++) {
      if (round > 1) {
        theirs = survivorOpponent(round, poolId, seed, survivorTarget(survivorStrength(yours, poolId), round));
      }
      const series = simulateSeries(yours, theirs, poolId, `bot-srv-${seed}-r${round}`);
      const shown: DraftState = { ...d, userRoster: yours, cpuRoster: theirs, history: round === 1 ? d.history : [] };
      const won = series.winner === "user";
      rounds.push({
        round,
        level: survivorLevel(round),
        game: botGameRow(
          botId,
          "survivor",
          shown,
          labels,
          survivorStrength(yours, poolId),
          survivorStrength(theirs, poolId),
          scoreLine(series),
          won,
          series,
        ),
      });
      if (!won) break;
      // His best player retires; the best free agent left takes the slot.
      const slot = retiringSlot(yours);
      const next = replacementChoices(freeAgents, taken)[0];
      if (slot < 0 || !next) break;
      yours = signReplacement(yours, slot, next);
      taken.add(next.id);
    }
    return rounds;
  });
}
