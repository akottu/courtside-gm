/**
 * How an AI GM plays each mode: one BotModePlay per mode in BOT_MODE_PLAYS. The bot drafts against the mode's CPU
 * through the same engine a person uses and the series is played as the mode's page plays it; the server saves
 * and rates the row (src/server/botGames.ts) by reading the entry, not by asking which mode it has
 * (architecture-standards §8). A new mode the bots play is its id in BOT_MODES and its entry here: the
 * `satisfies` below makes a missing one a type error.
 *
 * Each entry is built from one of the kinds of game in botModeKinds.ts (a 5-man draft, the CPU arena's, or a
 * mode's own roster).
 */
import type { CpuDifficulty, CpuTier } from "@/domain/cpu/cpu";
import { runAgainstOneLevel } from "@/domain/cpu/cpuRating";
import { startNomination, type DraftState } from "@/domain/draft/draft";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "@/domain/modes/blacktop";
import {
  CINDERELLA_ROUND_COUNT,
  CINDERELLA_WINS_NEEDED,
  EXPECTED_SEEDS,
  seedFacility,
  seedLevel,
  yourFacility,
} from "@/domain/modes/cinderella";
import { deficitBudget } from "@/domain/modes/deficit";
import {
  facilityFor,
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITION_LABELS,
  gmTeamStrength,
  simulateGmSeries,
} from "@/domain/modes/fullGm";
import { SUNK_COST_BUDGET } from "@/domain/modes/modes";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import { random } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import { STARTING_BUDGET, type Side } from "@/domain/types";
import { playBotStandardGame, playBotSurvivorRun, scoreLine, type BotGameRow, type PoolCheck } from "./botPlay";

import {
  arena,
  bestOf7,
  fiveMan,
  ownRoster,
  type BotGame,
  type BotMode,
  type BotModePlay,
  type PlayedSeries,
} from "./botModeKinds";

/** The CPU level an AI GM's Playoff Run plays every round against. */
export const BOT_RUN_TIER: CpuTier = "all-star";

/** Gauntlet ladder, as on app/gauntlet: five rounds per tier, Legend forever. */
const GAUNTLET_TIERS: CpuDifficulty[] = ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"];
const gauntletTier = (round: number): CpuDifficulty =>
  GAUNTLET_TIERS[Math.min(Math.floor((round - 1) / 5), GAUNTLET_TIERS.length - 1)];

/** A bot's Cinderella round: the seed it meets (the favourite out of that part of the bracket). */
const cinderellaSeed = (round: number) => EXPECTED_SEEDS[Math.min(Math.max(round, 1), EXPECTED_SEEDS.length) - 1];

/** Playoff Run: three rounds against the same CPU, out at the first series lost. */
function playoffRun(d: DraftState, game: BotGame): PlayedSeries {
  let roundsWon = 0;
  let series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-po-0-${game.seed}`);
  while (series.winner === "user" && roundsWon < 2) {
    roundsWon++;
    series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-po-${roundsWon}-${game.seed}`);
  }
  const champion = series.winner === "user";
  if (champion) roundsWon = 3;
  return { series, line: `${roundsWon}-${champion ? 0 : 1}`, won: champion };
}

export const BOT_MODE_PLAYS = {
  // A rated Standard game against a CPU level near the bot's.
  standard: {
    play: (g) => playBotStandardGame(g.botId, g.botSkill, g.seed, g.opponent ?? "starter", g.canPlay),
    flow: "cpu",
  },
  // A coin flip picks the side that starts with $10-20 against $25; the game saves $25 plus the bot's edge.
  deficit: fiveMan("deficit", {
    budgets: () => {
      const short = deficitBudget();
      const botShort = random("deficit-side") < 0.5;
      const user = botShort ? short : STARTING_BUDGET;
      const cpu = botShort ? STARTING_BUDGET : short;
      return { user, cpu, saved: STARTING_BUDGET + user - cpu };
    },
    cpuPlaysMode: true,
  }),
  mystery: fiveMan("mystery", { cpuPlaysMode: true }),
  blacktop: ownRoster("blacktop", {
    poolSize: BLACKTOP_POOL_SIZE,
    shuffleStream: "bt-shuffle",
    rules: "blacktop",
    budget: BLACKTOP_BUDGET,
    level: "starter",
    positionLabels: BLACKTOP_POSITION_LABELS,
    finish: (d, seed) => ({
      series: simulateBlacktopSeries(d.userRoster, d.cpuRoster, d.category, `bot-bt-${seed}`),
      strength: {
        user: blacktopTeamStrength(d.userRoster, d.category),
        cpu: blacktopTeamStrength(d.cpuRoster, d.category),
      },
      line: "1-0",
    }),
  }),
  "full-gm": ownRoster("full-gm", {
    poolSize: GM_POOL_SIZE,
    shuffleStream: "gm-shuffle",
    rules: "full-gm",
    budget: GM_BUDGET,
    level: "all-star",
    positionLabels: GM_POSITION_LABELS,
    finish: (d, seed) => {
      const series = simulateGmSeries(d.userRoster, d.cpuRoster, `bot-gm-${seed}`, d.category, {
        user: d.userBudget,
        cpu: d.cpuBudget,
      });
      const strength = (side: Side) =>
        gmTeamStrength(side === "user" ? d.userRoster : d.cpuRoster, d.category) +
        facilityFor(side === "user" ? d.userBudget : d.cpuBudget).bonus;
      return { series, strength: { user: strength("user"), cpu: strength("cpu") }, line: scoreLine(series) };
    },
  }),
  // A coin flip decides who puts the first player up.
  nomination: fiveMan("nomination", {
    start: (d) => startNomination(d, random("nominate-first") < 0.5 ? "user" : "cpu"),
  }),
  // $50 each, and every bid is paid, won or lost.
  "sunk-cost": fiveMan("sunk-cost", {
    budgets: () => ({
      user: SUNK_COST_BUDGET,
      cpu: SUNK_COST_BUDGET,
      saved: SUNK_COST_BUDGET,
      economy: SUNK_COST_BUDGET,
    }),
    start: (d) => ({ ...d, allPay: true }),
  }),
  xfactor: arena("xfactor", { series: (d, seed) => xfactorSeries(d, `bot-xf-${seed}`) }),
  "second-price": arena("second-price"),
  "give-and-take": arena("give-and-take"),
  "luxury-tax": arena("luxury-tax"),
  steal: arena("steal"),
  "bidding-war": arena("bidding-war"),
  // Each side's three pairs become its best five.
  "package-deal": arena("package-deal", {
    finish: (d) => ({
      ...d,
      rules: undefined,
      userRoster: expandPackageRoster(d, d.userRoster).roster,
      cpuRoster: expandPackageRoster(d, d.cpuRoster).roster,
    }),
  }),
  "falling-price": arena("falling-price"),
  downhill: arena("downhill"),
  "one-man-show": arena("one-man-show"),
  "snake-draft": arena("snake-draft"),
  "locker-room": arena("locker-room"),
  "pick-auction": arena("pick-auction"),
  "stock-market": arena("stock-market"),
  // The ladder: each round's CPU level, the round rated as the levels cleared.
  gauntlet: { ...fiveMan("gauntlet", { level: gauntletTier }), runRound: (next) => next, ratesRound: true },
  // Three series against an All-Star, rated series by series as a person's run is.
  "playoff-run": {
    ...fiveMan("playoff-run", { level: () => BOT_RUN_TIER, series: playoffRun }),
    ratedRun: (game) => runAgainstOneLevel(game.series_result, game.user_won, BOT_RUN_TIER),
  },
  // One game a round, win or go home, its facilities against the seed's; it starts over after the title.
  cinderella: {
    ...fiveMan("cinderella", {
      level: (round) => seedLevel(cinderellaSeed(round)),
      series: (d, game, mode) =>
        bestOf7(d, game, mode, {
          winsNeeded: CINDERELLA_WINS_NEEDED,
          adjust: {
            user: yourFacility(game.round - 1).bonus,
            cpu: seedFacility(cinderellaSeed(game.round)).bonus,
          },
        }),
    }),
    runRound: (next) => ((next - 1) % CINDERELLA_ROUND_COUNT) + 1,
    opponent: (round) => seedLevel(cinderellaSeed(round)),
  },
  // A whole run, each round its own game (one game alone is a plain draft and best-of-7).
  survivor: { ...fiveMan("survivor"), run: playBotSurvivorRun },
} satisfies Record<BotMode | "standard", BotModePlay>;

/**
 * One finished game of `mode` for a bot. `gauntletRound` is the bot's next
 * round of a run (its current streak + 1). Returns null if no pool fits.
 */
export function playBotGame(
  mode: BotMode,
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  gauntletRound = 1,
  /** The CPU level it plays (the 1v1 modes; runs pick their own). */
  opponent?: CpuDifficulty,
  /** The pool to draft from (Daily Mode's day); a random one that fits otherwise. */
  pool?: string,
  /** The pools a random one is drawn from: the bot's own. */
  canPlay: PoolCheck = () => true,
): BotGameRow | null {
  const play: BotModePlay = BOT_MODE_PLAYS[mode];
  return play.play({ botId, botSkill, seed, round: gauntletRound, opponent, pool, canPlay }) as BotGameRow | null;
}
