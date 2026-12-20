/**
 * Bot accounts playing the alternative modes for real: each bot drafts
 * against the mode's CPU through the same engine a person uses (its bids
 * come from the CPU bidding logic at the bot's own skill level), and the
 * series is simulated exactly as the mode's page does. The rows look like
 * any other saved game, so a bot's game opens as a full recap.
 *
 * Used by the nightly backfill cron (app/api/cron/backfill).
 */
import "server-only";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "@/domain/modes/blacktop";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { CPU_TIER_IDS, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "@/domain/cpu/cpu";
import { duelDraft } from "@/domain/cpu/cpuArena";
import { brainHints } from "@/domain/cpu/cpuBrain";
import { isMysteryDraft, withHints } from "@/domain/cpu/mysteryBrain";
import { modeStrength } from "@/domain/modes/modes";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import { runAgainstOneLevel } from "@/domain/cpu/cpuRating";
import { rewardGame } from "./rewards";
import type { Bot } from "@/domain/pvp/bots";
import type { SupabaseClient } from "@supabase/supabase-js";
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
  createDraft,
  createDraftFromPool,
  nominate,
  startNomination,
  type DraftState,
} from "@/domain/draft/draft";
import {
  facilityFor,
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITION_LABELS,
  gmTeamStrength,
  simulateGmSeries,
} from "@/domain/modes/fullGm";
import { historyOf, serializeModeRoster, seriesLogOf, type GameMode } from "@/domain/modes/modeRecord";
import { challengeSeed } from "@/domain/progression/weeklyChallenge";
import { challengeCpu, dailyCpu } from "@/domain/progression/boardLevels";
import { currentModeWeek, easternDay, modeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { buildGameRecord, type NewGameRecord } from "@/domain/gameRecord";
import { drawPool, getPool } from "@/domain/players/pools";
import { MIN_RANDOM_POOL, pickRandomPool } from "@/domain/players/randomPool";
import { playablePools } from "./serverPoolCheck";
import { random, withSeed } from "@/domain/rng";
import { luxuryTaxes } from "@/domain/modes/luxuryTax";
import { oneManAdjust } from "@/domain/modes/oneManShow";
import { lockerRoomAdjust } from "@/domain/modes/lockerRoom";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import {
  CINDERELLA_ROUND_COUNT,
  CINDERELLA_WINS_NEEDED,
  EXPECTED_SEEDS,
  seedFacility,
  seedLevel,
  yourFacility,
} from "@/domain/modes/cinderella";

/** A bot's Cinderella round: the seed it meets (the favourite out of that part of the bracket). */
const cinderellaSeed = (round: number) => EXPECTED_SEEDS[Math.min(Math.max(round, 1), EXPECTED_SEEDS.length) - 1];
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

/** Most rounds one Survivor run of an AI GM's goes (each is a saved game; a person's run has no end). */
export const BOT_SURVIVOR_MAX_ROUNDS = 6;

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

/** Modes the bots play through the CPU arena's draft (both sides are CPU brains there). */
const ARENA_BOT_MODES = [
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
] as const;
type ArenaBotMode = (typeof ARENA_BOT_MODES)[number];
const isArenaBotMode = (m: string): m is ArenaBotMode => (ARENA_BOT_MODES as readonly string[]).includes(m);
export type BotMode = (typeof BOT_MODES)[number];

/** Gauntlet ladder, as on app/gauntlet: five rounds per tier, Legend forever. */
/** The CPU level an AI GM's Playoff Run plays every round against. */
const BOT_RUN_TIER: CpuTier = "all-star";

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

/**
 * A bot's own Daily Draft or Weekly Challenge: the draft a person gets (the
 * day's pool; or the week's seeded draw of 80+ players against an All-NBA
 * CPU), played out by the bot and saved exactly like a person's game, win or
 * lose. Returns null if today's pool is too small.
 */
export function playBotBoardGame(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  board: { kind: "daily" } | { kind: "weekly"; week: string; category: string },
): (NewGameRecord & { mode: "cpu"; played_at?: string }) | null {
  let start: DraftState;
  if (board.kind === "daily") {
    const daily = dailyTheme();
    if (daily.pool.length < 10) return null;
    start = withSeed(seed, () =>
      createDraftFromPool(daily.theme.id, daily.pool, ["user"], false, dailyCpu(daily.dateLabel)),
    );
  } else {
    // The week's draw, as everyone gets it; then the bot's own choices.
    start = withSeed(challengeSeed(board.week), () =>
      createDraft(
        board.category,
        getPool(board.category).filter((p) => p.rating >= 80),
      ),
    );
    start.difficulty = challengeCpu(board.week);
  }
  return withSeed(seed, () => finishBoardGame(botId, botSkill, seed, start, board));
}

function finishBoardGame(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  start: DraftState,
  board: { kind: "daily" } | { kind: "weekly"; week: string },
): (NewGameRecord & { mode: "cpu"; played_at?: string }) | null {
  const d = playBotDraft(start, botSkill);
  if (d.phase !== "done") return null;
  const series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-board-${seed}`);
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
      challengeWeek: board.kind === "weekly" ? board.week : null,
    }),
    mode: "cpu",
  };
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
/** Which pools a bot may draft from: the ones it owns (unlocked and bought), as for a person. */
type PoolCheck = (poolId: string) => boolean;
const everyPool: PoolCheck = () => true;

export function playBotGame(
  mode: BotMode,
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  gauntletRound = 1,
  /** The CPU level it plays (the 1v1 modes; runs pick their own). */
  opponent?: CpuDifficulty,
  /** The pool to draft from (Mode of the Week's day); a random one that fits otherwise. */
  pool?: string,
  /** The pools a random one is drawn from: the bot's own. */
  canPlay: PoolCheck = everyPool,
): BotGameRow | null {
  if (isArenaBotMode(mode)) return playArenaBotGame(mode, botId, botSkill, seed, opponent ?? "starter", pool, canPlay);
  return withSeed(seed, () => playSeededBotGame(mode, botId, botSkill, seed, gauntletRound, opponent, pool, canPlay));
}

/** playBotGame inside its seed: every pick, pool and series draw comes from it. */
function playSeededBotGame(
  mode: BotMode,
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  gauntletRound: number,
  opponent?: CpuDifficulty,
  wantPool?: string,
  canPlay: PoolCheck = everyPool,
): BotGameRow | null {
  if (mode === "blacktop") {
    const poolId = wantPool ?? pickRandomPool(BLACKTOP_POOL_SIZE, canPlay);
    const pool = shuffled(getPool(poolId), "bt-shuffle").slice(0, BLACKTOP_POOL_SIZE);
    if (pool.length < BLACKTOP_POOL_SIZE) return null;
    const d = playBotDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: opponent ?? "starter",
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
    const poolId = wantPool ?? pickRandomPool(GM_POOL_SIZE, canPlay);
    const pool = shuffled(getPool(poolId), "gm-shuffle").slice(0, GM_POOL_SIZE);
    if (pool.length < GM_POOL_SIZE) return null;
    const d = playBotDraft(
      createModeDraft({
        category: poolId,
        pool,
        difficulty: opponent ?? "all-star",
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
  const poolId = wantPool ?? pickRandomPool(MIN_RANDOM_POOL, canPlay);
  const sunk = mode === "sunk-cost";
  // Deficit: a coin flip picks the side that starts with $10-20 against $25.
  const deficitShort = mode === "deficit" ? 10 + Math.floor(random("deficit-budget") * 11) : 0;
  const botShort = random("deficit-side") < 0.5;
  const startBudget = mode === "deficit" ? (botShort ? deficitShort : 25) : sunk ? 50 : undefined;
  const cpuStart = mode === "deficit" ? (botShort ? 25 : deficitShort) : sunk ? 50 : 25;
  const cpuDifficulty: CpuDifficulty =
    mode === "gauntlet"
      ? gauntletTier(gauntletRound)
      : mode === "playoff-run"
        ? BOT_RUN_TIER
        : mode === "cinderella"
          ? seedLevel(cinderellaSeed(gauntletRound))
          : (opponent ?? "starter");
  const created = createModeDraft({
    category: poolId,
    pool: drawPool(poolId),
    difficulty: cpuDifficulty,
    userBudget: startBudget,
    cpuBudget: cpuStart,
    // The CPU plays each mode's own levels (and in Mystery knows only what it would).
    ...(mode === "mystery" || mode === "deficit" ? { mode } : {}),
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

  // Cinderella: one game, win or go home, its facilities against the seed's.
  const series = simulateSeries(
    d.userRoster,
    d.cpuRoster,
    d.category,
    `bot-${mode}-${seed}`,
    mode === "cinderella"
      ? {
          winsNeeded: CINDERELLA_WINS_NEEDED,
          adjust: {
            user: yourFacility(gauntletRound - 1).bonus,
            cpu: seedFacility(cinderellaSeed(gauntletRound)).bonus,
          },
        }
      : {},
  );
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
  // Deficit saves $25 plus the bot's edge (src/data/modeSave).
  if (startBudget !== undefined) game.start_budget = mode === "deficit" ? 25 + startBudget - cpuStart : startBudget;
  return game;
}

/**
 * The newer modes, drafted the way the CPU arena does (src/domain/cpu/cpuArena): the
 * bot's side bids with the CPU brain at the bot's skill, the CPU's at its
 * level, on that mode's real rules; then the series plays out as the mode's
 * page plays it.
 */
function playArenaBotGame(
  mode: ArenaBotMode,
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  opponent: CpuDifficulty,
  pool?: string,
  canPlay: PoolCheck = everyPool,
): BotGameRow | null {
  const poolId = pool ?? pickRandomPool(poolPlayersNeeded(mode), canPlay);
  let d = duelDraft(
    mode,
    normalizeDifficulty(botSkill) as CpuTier,
    normalizeDifficulty(opponent) as CpuTier,
    seed,
    poolId,
  );
  if (d.phase !== "done") return null;
  return withSeed(seed, () => {
    if (mode === "package-deal") {
      // Each side's three pairs become its best five.
      d = {
        ...d,
        rules: undefined,
        userRoster: expandPackageRoster(d, d.userRoster).roster,
        cpuRoster: expandPackageRoster(d, d.cpuRoster).roster,
      };
    }
    const tax = mode === "luxury-tax" ? luxuryTaxes(d) : null;
    const lean = mode === "one-man-show" ? oneManAdjust(d) : mode === "locker-room" ? lockerRoomAdjust(d) : null;
    const series =
      mode === "xfactor"
        ? xfactorSeries(d, `bot-xf-${seed}`)
        : simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-${mode}-${seed}`, {
            ...(tax ? { adjust: { user: -tax.user, cpu: -tax.cpu } } : {}),
            ...(lean ? { adjust: lean } : {}),
          });
    const strength = (side: "userRoster" | "cpuRoster") =>
      mode === "xfactor" || mode === "luxury-tax" || mode === "one-man-show" || mode === "locker-room"
        ? modeStrength(mode, d[side], d.category)
        : standardStrength(d, side);
    const labels = [...rulesOf(d).slotLabels] as string[];
    return row(
      botId,
      mode,
      d,
      labels,
      strength("userRoster"),
      strength("cpuRoster"),
      scoreLine(series),
      series.winner === "user",
      series,
    );
  });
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
): (NewGameRecord & { mode: "cpu"; played_at?: string }) | null {
  const poolId = pickRandomPool(MIN_RANDOM_POOL, canPlay);
  return withSeed(seed, () => {
    const start = createDraft(poolId, getPool(poolId));
    start.difficulty = opponent;
    const d = playBotDraft(start, botSkill);
    if (d.phase !== "done") return null;
    const series = simulateSeries(d.userRoster, d.cpuRoster, d.category, `bot-std-${seed}`);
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
        challengeWeek: null,
      }),
      mode: "cpu",
    };
  });
}

/** A CPU level near the bot's own: one below, the same, or one above. */
export function opponentFor(botSkill: CpuDifficulty, roll: number): CpuTier {
  const i = CPU_TIER_IDS.indexOf(normalizeDifficulty(botSkill) as CpuTier);
  const j = Math.max(0, Math.min(CPU_TIER_IDS.length - 1, i + Math.floor(roll * 3) - 1));
  return CPU_TIER_IDS[j];
}

/** A bot's next Gauntlet round: its current streak + 1. */
/** A run's next round for a bot: its wins in a row in `mode` since its last loss, plus one. */
async function nextRunRound(db: SupabaseClient, botId: string, mode: "gauntlet" | "cinderella"): Promise<number> {
  const { data: past } = await db
    .from("games")
    .select("user_won")
    .eq("mode", mode)
    .eq("user_id", botId)
    .order("played_at", { ascending: false })
    .limit(50);
  const streak = (past ?? []).findIndex((g) => !g.user_won);
  return 1 + (streak === -1 ? (past ?? []).length : streak);
}

/**
 * A bot plays one game of `mode` against a CPU near its level, saves it like
 * anyone's game, and rates it (its rating moves; the CPU's doesn't, since
 * only games against people move a CPU's rating). Returns a line for the log.
 */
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
): { round: number; level: CpuTier; game: BotGameRow }[] | null {
  return withSeed(seed, () => {
    const poolId = pickRandomPool(SURVIVOR_MIN_POOL, canPlay);
    const pool = drawPool(poolId);
    const d = playBotDraft(createModeDraft({ category: poolId, pool, difficulty: survivorLevel(1) }), botSkill);
    if (d.phase !== "done") return null;
    const labels = [...rulesOf(d).slotLabels];
    const freeAgents = survivorFreeAgents(poolId, pool);
    const taken = new Set(d.userRoster.flatMap((e) => (e ? [e.player.id] : [])));
    const rounds: { round: number; level: CpuTier; game: BotGameRow }[] = [];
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
        game: row(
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

/** Plays and saves a bot's Survivor run, each round rated against that round's CPU level. */
async function playAndSaveBotSurvivor(
  db: SupabaseClient,
  bot: Bot,
  seed: string,
  canPlay: PoolCheck,
  playedAt?: string,
): Promise<string> {
  const run = playBotSurvivorRun(bot.id, bot.skill, seed, canPlay);
  if (!run) return `${bot.name} survivor: no pool fit`;
  let coins = 0;
  for (const { level, game } of run) {
    if (playedAt) game.played_at = playedAt;
    const { data, error } = await db
      .from("games")
      .insert(game as unknown as Record<string, unknown>)
      .select("id")
      .single();
    if (error || !data) return `${bot.name} survivor: ${error?.message ?? "not saved"}`;
    const reward = await rewardGame(db, bot.id, data.id as string, "mode", level, undefined, undefined, {
      moveCpu: false,
      aiGm: true,
    }).catch((e: Error) => e);
    if (reward instanceof Error) return `${bot.name} survivor: saved, not rewarded (${reward.message})`;
    coins += reward.total;
  }
  const last = run[run.length - 1];
  return `${bot.name} survivor: ${last.game.user_won ? `survived ${run.length}` : `out in round ${last.round}`} +${coins}c`;
}

export async function playAndSaveBotGame(
  db: SupabaseClient,
  bot: Bot,
  mode: BotMode | "standard",
  seed: string,
  playedAt?: string,
  /** Mode of the Week: the day's pool and CPU level, and the try the game counts as. */
  week?: { id: string; day: string; pool: string; cpu: CpuDifficulty },
): Promise<string> {
  // Cinderella starts over after the title (six wins in a row).
  const round =
    mode === "gauntlet"
      ? await nextRunRound(db, bot.id, "gauntlet")
      : mode === "cinderella"
        ? (((await nextRunRound(db, bot.id, "cinderella")) - 1) % CINDERELLA_ROUND_COUNT) + 1
        : 1;
  // Bots draft only in pools they own, as people do: buying pools (botShop) opens more.
  const canPlay = await playablePools(db, bot.id);
  if (mode === "survivor") return playAndSaveBotSurvivor(db, bot, seed, canPlay, playedAt);
  // A run's round plays its own CPU level (and is rated against it); the 1v1 modes one near the bot's.
  const opponent =
    week?.cpu ??
    (mode === "cinderella" ? seedLevel(cinderellaSeed(round)) : opponentFor(bot.skill, random(`${seed}:opponent`)));
  const game =
    mode === "standard"
      ? playBotStandardGame(bot.id, bot.skill, seed, opponent, canPlay)
      : playBotGame(mode, bot.id, bot.skill, seed, round, opponent, week?.pool, canPlay);
  if (!game) return `${bot.name} ${mode}: no pool fit`;
  if (playedAt) game.played_at = playedAt;
  const { data, error } = await db
    .from("games")
    .insert(game as Record<string, unknown>)
    .select("id")
    .single();
  if (error || !data) return `${bot.name} ${mode}: ${error?.message ?? "not saved"}`;
  if (week) {
    // The bot's one ranked try today, already played: it goes on the week's board like anyone's.
    const entry = await db
      .from("mode_week_entries")
      .upsert(
        { week: week.id, day: week.day, user_id: bot.id, game_id: data.id },
        { onConflict: "week,day,user_id", ignoreDuplicates: true },
      );
    if (entry.error) return `${bot.name} ${mode}: saved, not on the week's board (${entry.error.message})`;
  }
  // Paid and rated like anyone's game: game coins, Gauntlet levels, streak and
  // missions (src/server/rewards). Its rating moves; the CPU's doesn't.
  const reward = await rewardGame(
    db,
    bot.id,
    data.id as string,
    mode === "standard" ? "cpu" : "mode",
    opponent,
    // A Playoff Run is rated series by series, as a person's is; the bot's rounds are all against an All-Star CPU.
    mode === "playoff-run" ? runAgainstOneLevel(game.series_result, game.user_won, BOT_RUN_TIER) : undefined,
    mode === "gauntlet" ? round : undefined,
    { moveCpu: false, aiGm: true },
  ).catch((e: Error) => e);
  if (reward instanceof Error) return `${bot.name} ${mode}: saved, not rewarded (${reward.message})`;
  const rated = reward.rating;
  return `${bot.name} ${mode} vs ${opponent}: ${game.user_won ? "won" : "lost"} ${game.series_result}${
    rated ? ` (${rated.change >= 0 ? "+" : ""}${rated.change})` : ""
  } +${reward.total}c`;
}

const isBotMode = (m: string): m is BotMode => (BOT_MODES as readonly string[]).includes(m);

/**
 * A bot's try at today's Mode of the Week, once a day: the day's mode, pool
 * and CPU level, saved and put on the week's board like a person's ranked try.
 * Null when it has already played today (or the week's mode isn't one bots play).
 */
export async function botPlayModeWeek(db: SupabaseClient, bot: Bot, now: Date): Promise<string | null> {
  const week = currentModeWeek(now);
  const run = modeWeekDay(week, easternDay(now));
  if (!isBotMode(run.mode)) return null;
  const { data: had, error } = await db
    .from("mode_week_entries")
    .select("game_id")
    .eq("week", week.id)
    .eq("day", run.day)
    .eq("user_id", bot.id)
    .maybeSingle();
  if (error) return `${bot.name} mode of the week: ${error.message}`;
  if (had) return null;
  const line = await playAndSaveBotGame(db, bot, run.mode, `${run.seed}:${bot.id}`, now.toISOString(), {
    id: week.id,
    day: run.day,
    pool: run.pool,
    cpu: run.cpu,
  });
  return `mode of the week: ${line}`;
}
