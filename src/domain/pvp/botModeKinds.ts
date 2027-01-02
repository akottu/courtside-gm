/**
 * The kinds of game an AI GM plays, as builders of a BotModePlay: a standard 5-man draft with a mode's own
 * budgets, CPU level, start and series (`fiveMan`); a draft through the CPU arena, both sides' bids from the CPU
 * brain (`arena`, src/domain/cpu/cpuArena); and a mode with its own roster (`ownRoster`: Blacktop, Full GM). Each
 * mode's entry, built from one of these, is in botModes.ts (BOT_MODE_PLAYS); the interface and the list of modes
 * are here so the builders can name them.
 */
import type { CpuDifficulty, CpuTier } from "@/domain/cpu/cpu";
import { normalizeDifficulty } from "@/domain/cpu/cpu";
import { duelDraft, type ArenaMode } from "@/domain/cpu/cpuArena";
import { type RunSeries } from "@/domain/cpu/cpuRating";
import { createModeDraft, rulesOf, type DraftState } from "@/domain/draft/draft";
import type { DraftRulesId } from "@/domain/draft/draftRules";
import { type BlacktopSeriesResult } from "@/domain/modes/blacktop";
import { modeEngine } from "@/domain/modes/modeEngines";
import { modeStrength, type GameModeId } from "@/domain/modes/modes";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import { drawPool, getPool } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries, type SeriesResult } from "@/domain/simulation/simulation";
import { STARTING_BUDGET, type Player, type Side } from "@/domain/types";
import {
  botGameRow,
  playBotDraft,
  scoreLine,
  sideStrength,
  type BotCpuGameRow,
  type BotGameRow,
  type BotRunRound,
  type PoolCheck,
} from "./botPlay";

/** The modes bots play: every alternative mode (src/server/botTick through the day, plus one each a night). */
export const BOT_MODES = [
  "deficit",
  "mystery",
  "blacktop",
  "full-gm",
  "nomination",
  "sunk-cost",
  "xfactor",
  "second-price",
  "give-and-take",
  "luxury-tax",
  "steal",
  "bidding-war",
  "package-deal",
  "falling-price",
  "downhill",
  "one-man-show",
  "snake-draft",
  "locker-room",
  "pick-auction",
  "stock-market",
  "gauntlet",
  "playoff-run",
  "cinderella",
  "survivor",
] as const;
export type BotMode = (typeof BOT_MODES)[number];

/** One game a bot is about to play. */
export interface BotGame {
  botId: string;
  botSkill: CpuDifficulty;
  seed: string;
  /** The bot's round of a run (its wins in a row + 1); 1 outside a run. */
  round: number;
  /** The CPU level it plays, when the game doesn't pick its own. */
  opponent?: CpuDifficulty;
  /** The pool to draft from (Daily Mode's day); a random one it owns otherwise. */
  pool?: string;
  canPlay: PoolCheck;
}

/** A finished game, as saved. */
export type BotSavedGame = BotGameRow | BotCpuGameRow;

/** Everything about how a bot plays a mode, and how the server saves and rates the game. */
export interface BotModePlay {
  /** One game: the draft against the CPU and the series, as a saved row. Null when no pool fits. */
  play(game: BotGame): BotSavedGame | null;
  /** A whole run of rounds, each its own game rated against its own level (Survivor), played in place of one game. */
  run?(botId: string, botSkill: CpuDifficulty, seed: string, canPlay: PoolCheck): BotRunRound[] | null;
  /** How the game is paid and rated. Default: as a mode's game. */
  flow?: "cpu";
  /** A run's round, from the bot's wins in a row in the mode plus one. Default: not a run (round 1). */
  runRound?(next: number): number;
  /** The CPU level a round is played and rated against, when the round decides it. Default: one near the bot's. */
  opponent?(round: number): CpuDifficulty;
  /** A run rated series by series (Playoff Run). */
  ratedRun?(game: BotSavedGame): RunSeries[];
  /** Whether the round goes to the rating (the Gauntlet's levels cleared). */
  ratesRound?: boolean;
}

/** The series a 5-man mode plays, its score line and whether the bot won. */
export interface PlayedSeries {
  series: SeriesResult;
  line: string;
  won: boolean;
}

/** What a 5-man mode does differently from a plain draft and best-of-7 against the CPU. */
interface FiveManRules {
  /** Each side's starting money, and the start budget saved with the game (Deficit, Sunk Cost). */
  budgets?(): { user: number; cpu: number; saved: number; economy?: number };
  /** The CPU level the round plays. Default: the opponent given (a Starter if none). */
  level?(round: number): CpuDifficulty;
  /** The CPU plays the mode's own levels (and in Mystery knows only what it would). */
  cpuPlaysMode?: boolean;
  /** What the mode sets on the fresh draft. */
  start?(d: DraftState): DraftState;
  /** The series. Default: a best-of-7. */
  series?(d: DraftState, game: BotGame, mode: BotMode): PlayedSeries;
}

export const bestOf7 = (d: DraftState, game: BotGame, mode: BotMode, options = {}): PlayedSeries => {
  const series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-${mode}-${game.seed}`, options);
  return { series, line: scoreLine(series), won: series.winner === "user" };
};

/** A standard 5-man draft against the CPU, with the mode's own rules. */
export function fiveMan(mode: BotMode, rules: FiveManRules = {}): BotModePlay {
  return {
    play: (game) =>
      withSeed(game.seed, () => {
        const poolId = game.pool ?? pickRandomPool(MIN_RANDOM_POOL, game.canPlay);
        const budgets = rules.budgets?.();
        const created = createModeDraft({
          category: poolId,
          pool: drawPool(poolId),
          difficulty: rules.level ? rules.level(game.round) : (game.opponent ?? "starter"),
          userBudget: budgets?.user,
          cpuBudget: budgets?.cpu ?? STARTING_BUDGET,
          ...(rules.cpuPlaysMode ? { mode } : {}),
          ...(budgets?.economy ? { economyBudget: budgets.economy } : {}),
        });
        const d = playBotDraft(rules.start ? rules.start(created) : created, game.botSkill);
        const played = rules.series ? rules.series(d, game, mode) : bestOf7(d, game, mode);
        const row = botGameRow(
          game.botId,
          mode,
          d,
          [...rulesOf(d).slotLabels],
          sideStrength(d, "userRoster"),
          sideStrength(d, "cpuRoster"),
          played.line,
          played.won,
          played.series,
        );
        if (budgets) row.start_budget = budgets.saved;
        return row;
      }),
  };
}

/** What an arena mode does differently after its draft: the rosters it plays with, its series. */
interface ArenaRules {
  finish?(d: DraftState): DraftState;
  series?(d: DraftState, seed: string): SeriesResult;
}

/**
 * The newer modes, drafted the way the CPU arena does: the bot's side bids with the CPU brain at the bot's skill,
 * the CPU's at its level, on that mode's real rules; then the series plays out as the mode's page plays it (the
 * mode's own series adjustment and team strength, src/domain/modes/modeEngines).
 */
/** A mode the bots play through the CPU arena: one of its modes, and a rated head-to-head one. */
type ArenaBotMode = ArenaMode & GameModeId & BotMode;

export function arena(mode: ArenaBotMode, rules: ArenaRules = {}): BotModePlay {
  return {
    play: (game) => {
      const poolId = game.pool ?? pickRandomPool(poolPlayersNeeded(mode), game.canPlay);
      const drafted = duelDraft(
        mode,
        normalizeDifficulty(game.botSkill) as CpuTier,
        normalizeDifficulty(game.opponent ?? "starter") as CpuTier,
        game.seed,
        poolId,
      );
      if (drafted.phase !== "done") return null;
      return withSeed(game.seed, () => {
        const d = rules.finish ? rules.finish(drafted) : drafted;
        const adjust = modeEngine(mode).seriesAdjust?.(d);
        const series = rules.series
          ? rules.series(d, game.seed)
          : simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-${mode}-${game.seed}`, adjust ? { adjust } : {});
        const strength = (side: "userRoster" | "cpuRoster") => modeStrength(mode, d[side], d.category);
        return botGameRow(
          game.botId,
          mode,
          d,
          [...rulesOf(d).slotLabels] as string[],
          strength("userRoster"),
          strength("cpuRoster"),
          scoreLine(series),
          series.winner === "user",
          series,
        );
      });
    },
  };
}

/** A mode with its own roster (Blacktop, Full GM): the pool shuffled and cut to its size, both sides its budget. */
interface OwnRosterRules {
  poolSize: number;
  shuffleStream: string;
  rules: DraftRulesId;
  budget: number;
  level: CpuDifficulty;
  positionLabels: Record<string, string>;
  /** The series, each side's strength and the score line. */
  finish(
    d: DraftState,
    seed: string,
  ): { series: SeriesResult | BlacktopSeriesResult; strength: Record<Side, number>; line: string };
}

const shuffled = (players: Player[], stream: string) => [...players].sort(() => random(stream) - 0.5);

export function ownRoster(mode: BotMode, rules: OwnRosterRules): BotModePlay {
  return {
    play: (game) =>
      withSeed(game.seed, () => {
        const poolId = game.pool ?? pickRandomPool(rules.poolSize, game.canPlay);
        const pool = shuffled(getPool(poolId), rules.shuffleStream).slice(0, rules.poolSize);
        if (pool.length < rules.poolSize) return null;
        const d = playBotDraft(
          createModeDraft({
            category: poolId,
            pool,
            difficulty: game.opponent ?? rules.level,
            rules: rules.rules,
            userBudget: rules.budget,
            cpuBudget: rules.budget,
          }),
          game.botSkill,
        );
        const { series, strength, line } = rules.finish(d, game.seed);
        const labels = rulesOf(d).slotLabels.map((p) => rules.positionLabels[p] ?? p);
        return botGameRow(
          game.botId,
          mode,
          d,
          labels,
          strength.user,
          strength.cpu,
          line,
          series.winner === "user",
          series,
        );
      }),
  };
}
