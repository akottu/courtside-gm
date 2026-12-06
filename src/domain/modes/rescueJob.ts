/**
 * Rescue Job: a solo puzzle. You take over a draft at the halfway mark from a
 * GM who blew it: two or three weak players already signed, a few dollars
 * left. The CPU's half-built team is strong but nearly broke. Finish the
 * auction for the players left, then play the series.
 *
 * Every step is seeded from the puzzle and the step it is (not from the page),
 * so the same bids always meet the same CPU, the same coin flips and the same
 * series. That's what lets the server replay a try from the bids alone.
 *
 * A day's puzzle (`d~2026-12-03`) is the same for everyone; practice puzzles
 * (`x~<letters/digits>`) are fresh ones (src/domain/modes/puzzleIds).
 */
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { chemistryBoost } from "@/domain/draft/chemistry";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  bestSlotForPosition,
  cpuActionFor,
  flipPerspective,
  submitUserAction,
  type BidAction,
  type DraftState,
} from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { STABLE_POOLS } from "@/domain/players/stablePools";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "@/domain/types";
import { isDailyPuzzleId } from "./puzzleIds";
import { playerDirectory } from "@/domain/players/directory";

/** Players in the whole draft: the ones already signed and the ones still to come. */
export const RESCUE_PLAYERS = ROSTER_SIZE * 2;
/** How many players each side has signed when you take over. */
export const RESCUE_SIGNED = { min: 2, max: 3 } as const;
/** Your money when you take over, and the CPU's. */
export const RESCUE_USER_MONEY = { min: 7, max: 11 } as const;
export const RESCUE_CPU_MONEY = { min: 3, max: 6 } as const;
/**
 * Where each side's signings come from, as a share of the pool by rating
 * (0 the weakest, 1 the best): yours from the bottom, the CPU's from near the
 * top. The players still to come are drawn from everyone above your band.
 */
export const RESCUE_WEAK_BAND = [0, 0.4] as const;
export const RESCUE_STRONG_BAND = [0.6, 0.9] as const;
/** The CPU you're bidding against. */
export const RESCUE_CPU: CpuDifficulty = "all-star";
/**
 * Every puzzle is checked: the best CPU playing your side wins it, and
 * passing on everyone loses it. So a rescue is always there, and never free.
 */
export const RESCUE_CHECK_BOT: CpuDifficulty = "legend";
/** Players in at least this many pools: names people know. */
export const RESCUE_MIN_POOLS = 4;
/** A bid of this means a pass (moves are whole numbers so they store as integer[]). */
export const RESCUE_PASS = -1;

/** One of your moves: a bid in dollars, or RESCUE_PASS. */
export type RescueMove = number;

export interface RescuePuzzle {
  id: string;
  /** What every step and the series are seeded from: the id and which draw of it this is. */
  seed: string;
  daily: boolean;
  pool: string;
  /** The draft at the moment you take over. */
  start: DraftState;
  /** What the GM before you spent, and on whom (the story the page tells). */
  inherited: { spent: number; names: string[] };
}

const between = (stream: string, range: { min: number; max: number }) =>
  range.min + Math.floor(random(stream) * (range.max - range.min + 1));

/** Splits `total` dollars across players, more for the better ones; every share at least $1. */
function splitPaid(players: Player[], total: number): number[] {
  const weight = players.reduce((s, p) => s + p.rating, 0);
  const shares = players.map((p) => Math.max(1, Math.floor((total * p.rating) / weight)));
  shares[0] += total - shares.reduce((s, x) => s + x, 0);
  return shares;
}

/** A roster with these players signed at these prices, each in their least-penalty slot. */
function signed(players: Player[], paid: number[]): Roster {
  const roster: Roster = Array(ROSTER_SIZE).fill(null);
  players.forEach((player, i) => {
    roster[bestSlotForPosition(player.positions, roster)] = { player, paid: paid[i], userBid: 0, cpuBid: 0 };
  });
  return roster;
}

/** The draft you take over, drawn from the puzzle's id and try number. */
function drawStart(id: string, attempt: number, fame: Map<number, number>): Omit<RescuePuzzle, "daily"> {
  const seed = `rescue-job-${id}:${attempt}`;
  return withSeed(seed, () => {
    const pool = STABLE_POOLS[Math.floor(random("rescue-pool") * STABLE_POOLS.length)];
    const all = getPool(pool);
    const known = all.filter((p) => (fame.get(p.id) ?? 0) >= RESCUE_MIN_POOLS);
    const players = [...(known.length >= RESCUE_PLAYERS * 2 ? known : all)];
    for (let i = players.length - 1; i > 0; i--) {
      const j = Math.floor(random("rescue-shuffle") * (i + 1));
      [players[i], players[j]] = [players[j], players[i]];
    }
    const byRating = [...players].sort((a, b) => a.rating - b.rating);
    const band = ([lo, hi]: readonly [number, number]) =>
      new Set(byRating.slice(Math.floor(byRating.length * lo), Math.ceil(byRating.length * hi)).map((p) => p.id));
    const weak = band(RESCUE_WEAK_BAND);
    const strong = band(RESCUE_STRONG_BAND);
    const mine = players.filter((p) => weak.has(p.id)).slice(0, between("rescue-user-signed", RESCUE_SIGNED));
    const theirs = players.filter((p) => strong.has(p.id)).slice(0, between("rescue-cpu-signed", RESCUE_SIGNED));
    const taken = new Set([...mine, ...theirs].map((p) => p.id));
    const queue = players
      .filter((p) => !taken.has(p.id) && !weak.has(p.id))
      .slice(0, RESCUE_PLAYERS - mine.length - theirs.length);
    const userMoney = between("rescue-user-money", RESCUE_USER_MONEY);
    const cpuMoney = between("rescue-cpu-money", RESCUE_CPU_MONEY);
    const userPaid = splitPaid(mine, STARTING_BUDGET - userMoney);
    const [first, ...rest] = queue;
    const start: DraftState = {
      category: pool,
      pool: [...mine, ...theirs, ...queue],
      queue: rest,
      currentPlayer: first,
      userBudget: userMoney,
      cpuBudget: cpuMoney,
      userRoster: signed(mine, userPaid),
      cpuRoster: signed(theirs, splitPaid(theirs, STARTING_BUDGET - cpuMoney)),
      phase: "bidding",
      reveal: null,
      pendingEntry: null,
      placementOptions: null,
      tieCounts: {},
      autoAward: null,
      history: [],
      humans: ["user"],
      pendingSide: null,
      difficulty: RESCUE_CPU,
      rules: "standard",
      economyBudget: STARTING_BUDGET,
      mode: "rescue-job",
    };
    return { id, seed, pool, start, inherited: { spent: STARTING_BUDGET - userMoney, names: mine.map((p) => p.name) } };
  });
}

/** The step's own seed: the puzzle, how far the draft is, and what's happening. */
const stepSeed = (puzzle: Pick<RescuePuzzle, "seed">, state: DraftState, what: string) =>
  `${puzzle.seed}:${state.history.length}:${state.currentPlayer?.id ?? state.autoAward?.player.id ?? 0}:${what}`;

/** Whether a move can be made now: a bid you can afford, or a pass, while a player is up. */
export function canMove(state: DraftState, move: RescueMove): boolean {
  if (state.phase !== "bidding" || !state.currentPlayer || !Number.isInteger(move)) return false;
  if (move === RESCUE_PASS) return true;
  return move >= 0 && move <= Math.max(0, state.userBudget);
}

/** Your bid (or pass) on the player up, against the CPU's. Null if the move can't be made now. */
export function rescueBid(puzzle: Pick<RescuePuzzle, "seed">, state: DraftState, move: RescueMove): DraftState | null {
  if (!canMove(state, move)) return null;
  const action: BidAction = move === RESCUE_PASS ? { passed: true } : { passed: false, amount: move };
  return withSeed(stepSeed(puzzle, state, "bid"), () => submitUserAction(state, action));
}

/** The next step that needs no one: after a reveal, or the next free player once a side is full. */
export function rescueAdvance(puzzle: Pick<RescuePuzzle, "seed">, state: DraftState): DraftState {
  if (state.phase === "revealing") return withSeed(stepSeed(puzzle, state, "next"), () => advanceAfterReveal(state));
  if (state.phase === "auto-awarding")
    return withSeed(stepSeed(puzzle, state, "free"), () => awardNextFreePlayer(state));
  return state;
}

/** Plays through every step that needs no one, to the next bid or the end. */
export function rescueSettle(puzzle: Pick<RescuePuzzle, "seed">, state: DraftState): DraftState {
  let s = state;
  for (let guard = 0; guard < RESCUE_PLAYERS * 4 && (s.phase === "revealing" || s.phase === "auto-awarding"); guard++)
    s = rescueAdvance(puzzle, s);
  return s;
}

/** Your moves in a draft, read back from its history (a free player isn't a move). */
export function rescueMoves(state: DraftState): RescueMove[] {
  return state.history.filter((h) => !h.autoAwarded).map((h) => (h.userPassed ? RESCUE_PASS : h.userBid));
}

/** A whole try from its moves: the finished draft, or null if a move couldn't be made or the draft isn't over. */
export function rescueReplay(puzzle: RescuePuzzle, moves: RescueMove[]): DraftState | null {
  let s: DraftState | null = puzzle.start;
  for (const move of moves) {
    s = rescueBid(puzzle, rescueSettle(puzzle, s), move);
    if (!s) return null;
  }
  s = rescueSettle(puzzle, s);
  return s.phase === "done" ? s : null;
}

/** A finished draft's series: the puzzle's own dice, whoever is playing. */
export function rescueSeries(puzzle: Pick<RescuePuzzle, "seed" | "pool">, state: DraftState): SeriesResult {
  return withSeed(`${puzzle.seed}:series`, () => simulateSeries(state.userRoster, state.cpuRoster, puzzle.pool));
}

/** A side's team score, chemistry in (what the results and the board show). */
export const rescueTeamScore = (roster: Roster, pool: string) => teamStrength(roster) + chemistryBoost(roster, pool);

/** Plays a whole draft with one rule for your bids (the puzzle check's two lines of play). */
function playOut(puzzle: RescuePuzzle, choose: (state: DraftState, step: number) => RescueMove): DraftState | null {
  let s = rescueSettle(puzzle, puzzle.start);
  for (let step = 0; s.phase === "bidding" && step < RESCUE_PLAYERS * 3; step++) {
    const next = rescueBid(puzzle, s, choose(s, step));
    if (!next) return null;
    s = rescueSettle(puzzle, next);
  }
  return s.phase === "done" ? s : null;
}

/** The best CPU's move for your side (in its own seed, so it never shifts the CPU's draws). */
function botMove(puzzle: RescuePuzzle, state: DraftState, step: number): RescueMove {
  const a = withSeed(`${puzzle.seed}:check:${step}`, () => cpuActionFor(flipPerspective(state), RESCUE_CHECK_BOT));
  return a.passed ? RESCUE_PASS : Math.min(a.amount, Math.max(0, state.userBudget));
}

/**
 * A try as a CPU of level `skill` would bid it from your side (an AI GM's try
 * at the day's rescue): its moves, in its own seed so the CPU's draws never
 * shift. Null if the draft can't be finished.
 */
export function rescueMovesAs(puzzle: RescuePuzzle, skill: CpuDifficulty, seed: string): RescueMove[] | null {
  const done = playOut(puzzle, (state, step) => {
    const a = withSeed(`${seed}:${step}`, () => cpuActionFor(flipPerspective(state), skill));
    return a.passed ? RESCUE_PASS : Math.min(a.amount, Math.max(0, state.userBudget));
  });
  return done ? rescueMoves(done) : null;
}

/** The draft as the best CPU finishes it from your side (the check's winning line), or null if it can't. */
export function rescueBestLine(puzzle: RescuePuzzle): DraftState | null {
  return playOut(puzzle, (s, step) => botMove(puzzle, s, step));
}

/** Whether a drawn puzzle is fair: the best CPU on your side wins it, and passing on everyone loses it. */
export function rescueIsFair(puzzle: RescuePuzzle): boolean {
  const best = rescueBestLine(puzzle);
  if (!best || rescueSeries(puzzle, best).winner !== "user") return false;
  const idle = playOut(puzzle, () => RESCUE_PASS);
  return !!idle && rescueSeries(puzzle, idle).winner !== "user";
}

/** A puzzle from its id: the draft you take over, drawn again until it's a fair one. */
export function makeRescuePuzzle(id: string): RescuePuzzle {
  const fame = new Map(playerDirectory().map((p) => [p.id, p.pools]));
  const daily = isDailyPuzzleId(id);
  for (let attempt = 0; attempt < 60; attempt++) {
    const puzzle = { ...drawStart(id, attempt, fame), daily };
    if (rescueIsFair(puzzle)) return puzzle;
  }
  throw new Error(`No Rescue Job puzzle fits for ${id}`);
}

/** A share line: the day, the result and the team you finished with. */
export function rescueShare(puzzle: RescuePuzzle, series: SeriesResult, score: number): string {
  const head = `Courtside GM · Rescue Job${puzzle.daily ? ` · ${puzzle.id.slice(2)}` : ""}`;
  const won = series.winner === "user";
  const line = won
    ? `🛟 Rescued · won ${series.userWins}-${series.cpuWins} · team ${score.toFixed(1)}`
    : `❌ Sank · lost ${series.cpuWins}-${series.userWins} · team ${score.toFixed(1)}`;
  return `${head}\n${line}`;
}
