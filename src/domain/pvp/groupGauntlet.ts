/**
 * Group Gauntlet: last GM standing. Every round, everyone still in drafts
 * the same pool against the same seeded CPU, and the lowest team score goes
 * out (a tie for last goes to whoever kept more money; still dead even, and
 * nobody goes out that round). The CPU climbs from Rookie to Legend as the
 * field shrinks, so eight GMs make seven rounds. No series is simulated: the
 * team score is the whole result, so it's purely a bidding contest.
 *
 * Rounds move together. A round closes as soon as everyone still in has
 * played it, or at its deadline, when anyone who hasn't played it is out.
 *
 * Groups created before Nov 25 2026 (no `elimination` on the state) keep the
 * old rules, documented below and still supported until they finish:
 *
 * Legacy: 2–8 GMs climb the same seven-round CPU ladder, one round
 * per tier from Rookie to Legend, out at the first series lost. Every GM gets
 * the same pool and the same seeded CPU in each round, so the only thing that
 * differs between two runs is the decisions each GM made.
 *
 * Each GM plays on their own time before the group's deadline. The server
 * keeps every draft (lib + app/api/group): a GM sends one bid at a time and
 * gets back the states up to their next decision, so nobody can play a
 * round twice or see a round's series before they've finished drafting it.
 *
 * Placement: more rounds cleared is better. Between GMs who went out in the
 * same round, more games won in the series they lost is better, then a
 * bigger team-strength edge over that round's CPU. A full clear ranks by
 * fewest games lost across the run, then the edge in the last round.
 *
 * Everything here is pure; the seed is set by the caller.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  canUserBid,
  createModeDraft,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { CPU_TIER_COLORS } from "@/domain/cpu/cpu";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";

export const GAUNTLET_TIERS: { difficulty: CpuDifficulty; name: string; emoji: string; color: string }[] = [
  { difficulty: "rookie", name: "Rookie", emoji: "🌱", color: CPU_TIER_COLORS["rookie"] },
  { difficulty: "pro", name: "Pro", emoji: "⚡", color: CPU_TIER_COLORS["pro"] },
  { difficulty: "starter", name: "Starter", emoji: "🏀", color: CPU_TIER_COLORS["starter"] },
  { difficulty: "all-star", name: "All-Star", emoji: "⭐", color: CPU_TIER_COLORS["all-star"] },
  { difficulty: "superstar", name: "All-NBA", emoji: "💫", color: CPU_TIER_COLORS["superstar"] },
  { difficulty: "hall-of-fame", name: "Hall of Fame", emoji: "🏛️", color: CPU_TIER_COLORS["hall-of-fame"] },
  { difficulty: "legend", name: "Legend", emoji: "👑", color: CPU_TIER_COLORS["legend"] },
];

export const GAUNTLET_ROUNDS = GAUNTLET_TIERS.length;

/** How long GMs have from the start to play their runs: Custom Game picks one; Online is always a week. */
export const GAUNTLET_HOURS_OPTIONS = [24, 48, 168] as const;
export const DEFAULT_GAUNTLET_HOURS = 48;
export const ONLINE_GAUNTLET_HOURS = 168;
export const isGauntletHours = (h: unknown): h is (typeof GAUNTLET_HOURS_OPTIONS)[number] =>
  (GAUNTLET_HOURS_OPTIONS as readonly unknown[]).includes(h);
export const hoursLabel = (h: number) => (h === 168 ? "1 week" : h % 168 === 0 ? `${h / 168} weeks` : `${h} hours`);

/** How long each elimination round stays open: Custom Game picks one; Online is a day. */
export const GAUNTLET_ROUND_HOURS_OPTIONS = [1, 12, 24] as const;
export const DEFAULT_GAUNTLET_ROUND_HOURS = 24;
export const ONLINE_GAUNTLET_ROUND_HOURS = 24;
export const isGauntletRoundHours = (h: unknown): h is (typeof GAUNTLET_ROUND_HOURS_OPTIONS)[number] =>
  (GAUNTLET_ROUND_HOURS_OPTIONS as readonly unknown[]).includes(h);
export const roundHoursLabel = (h: number) => (h === 24 ? "a day" : h === 1 ? "an hour" : `${h} hours`);

export interface GauntletRoundSpec {
  category: string;
  difficulty: CpuDifficulty;
}

export interface GauntletRoundLog {
  round: number;
  won: boolean;
  userWins: number;
  cpuWins: number;
  /** Your team strength minus the CPU's, chemistry included. */
  gap: number;
  /** Out of time before finishing this round: ranks below anyone who played it. */
  forfeit?: true;
  /** Elimination rounds: the team score (chemistry included) and the money left over. */
  score?: number;
  moneyLeft?: number;
}

export interface GauntletEntry {
  userId: string;
  name: string;
  cpu: boolean;
  status: "playing" | "out" | "cleared";
  /** The round this GM has a draft open in, if any. */
  inRound: number | null;
  log: GauntletRoundLog[];
  /** Elimination: the round they went out in. */
  outRound?: number;
}

/** One closed elimination round: who went out, or nobody on a dead-even tie for last. */
export interface EliminationResult {
  round: number;
  out: string[];
  /** Out for not playing the round in time. */
  forfeit: boolean;
  /** Tied for last on score and money left, so nobody went out. */
  tie: boolean;
}

/** The elimination format's progress (absent on legacy groups). */
export interface EliminationInfo {
  /** The round being played now, or the last one once it's over. */
  round: number;
  /** How long each round stays open. */
  roundHours: number;
  /** A new pool every round, or one pool throughout. */
  randomPools: boolean;
  /** How many GMs started, which sets the CPU ladder. */
  field: number;
  results: EliminationResult[];
}

/** group_matches.gauntlet: the rounds (picked at create), then everyone's progress. */
export interface GauntletState {
  rounds: GauntletRoundSpec[];
  /** How long the runs stay open once it starts (48 on groups from before the choice). */
  hours?: number;
  players: GauntletEntry[];
  /** ISO time the runs close (legacy) or the current round closes (elimination). Set at start. */
  deadline: string | null;
  elimination?: EliminationInfo;
}

export type GauntletMove = { bid: number } | { pass: true } | { slot: number };

export const tierOf = (round: number) => GAUNTLET_TIERS[Math.min(Math.max(round, 1), GAUNTLET_ROUNDS) - 1];

export const roundsCleared = (e: Pick<GauntletEntry, "log">) => e.log.filter((l) => l.won).length;

/** The round this GM plays next, or null if their run is over. */
export function nextRound(e: GauntletEntry): number | null {
  return e.status === "playing" ? roundsCleared(e) + 1 : null;
}

/** The round's opening draft. Must run inside the round's seed. */
export function gauntletRoundDraft(spec: GauntletRoundSpec): DraftState {
  return settleForUser(
    createModeDraft({ category: spec.category, pool: drawPool(spec.category), difficulty: spec.difficulty }),
  );
}

/**
 * Runs the draft forward to the user's next decision, recording each step
 * (reveals, free transfers) so the screen can play them back. Out of money,
 * the user bids $0 automatically, as on the single-player screens.
 */
function stepsToDecision(state: DraftState): DraftState[] {
  const frames: DraftState[] = [];
  let s = state;
  for (let guard = 0; guard < 200; guard++) {
    if (s.phase === "revealing") s = advanceAfterReveal(s);
    else if (s.phase === "auto-awarding") s = awardNextFreePlayer(s);
    else if (s.phase === "bidding" && s.currentPlayer && !canUserBid(s))
      s = submitUserAction(s, { passed: false, amount: 0 });
    else break;
    frames.push(s);
  }
  return frames;
}

function settleForUser(state: DraftState): DraftState {
  return stepsToDecision(state).at(-1) ?? state;
}

/**
 * One move on the server's copy of a round. Returns every state from the move
 * to the next decision (the last one is the new draft). Must run inside the
 * round's seed. Throws on a move that doesn't fit the draft.
 */
export function applyGauntletMove(state: DraftState, move: GauntletMove): DraftState[] {
  let s: DraftState;
  if ("slot" in move) {
    if (state.phase !== "placing" || !state.placementOptions?.includes(move.slot))
      throw new Error("That slot isn't open.");
    s = placeUserPick(state, move.slot);
  } else {
    if (state.phase !== "bidding" || !state.currentPlayer) throw new Error("Nothing to bid on right now.");
    if ("bid" in move) {
      const amount = move.bid;
      if (!Number.isInteger(amount) || amount < 0 || amount > state.userBudget) {
        throw new Error(`Bid must be a whole number from $0 to $${state.userBudget}.`);
      }
      s = submitUserAction(state, { passed: false, amount });
    } else {
      s = submitUserAction(state, { passed: true });
    }
  }
  return [s, ...stepsToDecision(s)];
}

/**
 * A move under its round's seed. The server runs exactly this, and so does the
 * browser in The Cut against CPUs (it plays each move at once and the server
 * checks it behind), so both get the same frames.
 */
export const gauntletMoveSeeded = (roundSeed: string, state: DraftState, move: GauntletMove): DraftState[] =>
  withSeed(roundSeed, () => applyGauntletMove(state, move));

/** Every other seat is a CPU: The Cut against CPUs, started from its own page. */
export const soloVsCpus = (g: { players: { cpu: boolean }[] } | null | undefined): boolean =>
  Boolean(g && g.players.length > 1 && g.players.filter((p) => !p.cpu).length === 1);

export const isGauntletMove = (m: unknown): m is GauntletMove => {
  if (!m || typeof m !== "object") return false;
  const o = m as Record<string, unknown>;
  return typeof o.bid === "number" || o.pass === true || typeof o.slot === "number";
};

/** Team strength as the series sees it. */
export const gauntletStrength = (roster: Roster, category: string) =>
  teamStrength(roster) + chemistryBoost(roster, category);

/** The series for a finished round and its log line. Must run inside the round's series seed. */
export function scoreGauntletRound(draft: DraftState, round: number): { series: SeriesResult; log: GauntletRoundLog } {
  const series = simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `ggnt-r${round}`);
  const gap = gauntletStrength(draft.userRoster, draft.category) - gauntletStrength(draft.cpuRoster, draft.category);
  return {
    series,
    log: {
      round,
      won: series.winner === "user",
      userWins: series.userWins,
      cpuWins: series.cpuWins,
      gap: Number(gap.toFixed(2)),
    },
  };
}

/** An entry after one more round. */
export function withRound(e: GauntletEntry, log: GauntletRoundLog): GauntletEntry {
  const next = [...e.log.filter((l) => l.round !== log.round), log].sort((a, b) => a.round - b.round);
  const status = !log.won ? "out" : log.round >= GAUNTLET_ROUNDS ? "cleared" : "playing";
  return { ...e, log: next, status, inRound: null };
}

/** At the deadline, anyone still climbing goes out in the round they were on. */
export function closeEntry(e: GauntletEntry): GauntletEntry {
  const round = nextRound(e);
  if (round === null) return e;
  return withRound(e, { round, won: false, userWins: 0, cpuWins: 0, gap: 0, forfeit: true });
}

/** Sort key for one GM's run: compared lexicographically, larger is better. */
function runKey(e: GauntletEntry): number[] {
  const cleared = roundsCleared(e);
  if (cleared >= GAUNTLET_ROUNDS) {
    const lost = e.log.reduce((sum, l) => sum + l.cpuWins, 0);
    const last = e.log.find((l) => l.round === GAUNTLET_ROUNDS);
    return [cleared, 1, -lost, last?.gap ?? 0];
  }
  const out = e.log.find((l) => !l.won);
  if (!out) return [cleared, 0, 0, 0]; // still climbing
  return [cleared, out.forfeit ? -1 : 0, out.userWins, out.gap];
}

function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (Math.abs(d) > 1e-9) return d;
  }
  return 0;
}

/**
 * Standings, best first, with places (equal runs share a place). Runs still
 * going rank by how far they've got, so the table fills in as people finish.
 */
export function gauntletStandings(players: GauntletEntry[]): (GauntletEntry & { place: number })[] {
  const sorted = [...players].sort((a, b) => compareKeys(runKey(a), runKey(b)));
  const out: (GauntletEntry & { place: number })[] = [];
  sorted.forEach((e, i) => {
    const prev = out[i - 1];
    const tied = prev && compareKeys(runKey(prev), runKey(e)) === 0;
    out.push({ ...e, place: tied ? prev.place : i + 1 });
  });
  return out;
}

export const gauntletDone = (g: GauntletState) => g.players.every((p) => p.status !== "playing");

// ---------------------------------------------------------------------------
// Elimination format
// ---------------------------------------------------------------------------

export const isElimination = (
  g: Pick<GauntletState, "elimination"> | null | undefined,
): g is GauntletState & { elimination: EliminationInfo } => Boolean(g?.elimination);

/** The CPU tier with `alive` GMs left out of `field`: Rookie for the full field, Legend for the final two. */
export function eliminationTier(alive: number, field: number) {
  const top = GAUNTLET_TIERS.length - 1;
  const i = field <= 2 ? top : Math.round(((field - alive) * top) / (field - 2));
  return GAUNTLET_TIERS[Math.min(Math.max(i, 0), top)];
}

export const aliveEntries = (g: GauntletState) => g.players.filter((p) => p.status === "playing");

/** The round this GM still has to play, or null (done with it, or out). Works for both formats. */
export function roundToPlay(g: GauntletState, e: GauntletEntry): number | null {
  if (!isElimination(g)) return nextRound(e);
  if (e.status !== "playing") return null;
  const r = g.elimination.round;
  return e.log.some((l) => l.round === r) ? null : r;
}

/** A finished elimination draft's log line. */
export function scoreEliminationRound(draft: DraftState, round: number): GauntletRoundLog {
  const score = gauntletStrength(draft.userRoster, draft.category);
  const gap = score - gauntletStrength(draft.cpuRoster, draft.category);
  return {
    round,
    won: true,
    userWins: 0,
    cpuWins: 0,
    gap: Number(gap.toFixed(2)),
    score: Number(score.toFixed(2)),
    moneyLeft: draft.userBudget,
  };
}

/** An elimination entry with this round played. */
export function withEliminationRound(e: GauntletEntry, log: GauntletRoundLog): GauntletEntry {
  const next = [...e.log.filter((l) => l.round !== log.round), log].sort((a, b) => a.round - b.round);
  return { ...e, log: next, inRound: null };
}

/**
 * Closes the current round if it's ready: everyone still in has played it, or
 * its deadline has passed. Returns null if it isn't ready. `pickPool` gives the
 * next round's pool when pools change every round.
 *
 * Rules: anyone who didn't play in time is out (and nobody else that round).
 * Otherwise the lowest team score is out; tied for last, more money left
 * survives; still dead even, nobody goes out and the next round is played at
 * the same CPU tier. The last one standing wins. If everyone left forfeits,
 * they all go out together and the Gauntlet ends without a winner.
 */
export function resolveEliminationRound(
  g: GauntletState,
  opts: { now: number; deadlinePassed: boolean; pickPool: () => string },
): { gauntlet: GauntletState; done: boolean; result: EliminationResult } | null {
  if (!isElimination(g)) return null;
  const el = g.elimination;
  const round = el.round;
  const alive = aliveEntries(g);
  const played = alive.filter((p) => p.log.some((l) => l.round === round && !l.forfeit));
  const missing = alive.filter((p) => !played.includes(p));
  if (missing.length && !opts.deadlinePassed) return null;

  let out: string[];
  let forfeit = false;
  let tie = false;
  if (missing.length) {
    out = missing.map((p) => p.userId);
    forfeit = true;
  } else {
    const key = (p: GauntletEntry) => {
      const l = p.log.find((x) => x.round === round)!;
      return [l.score ?? 0, l.moneyLeft ?? 0];
    };
    const sorted = [...played].sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1]);
    const [low, next] = sorted;
    const same = next && Math.abs(key(low)[0] - key(next)[0]) < 1e-9 && key(low)[1] === key(next)[1];
    if (alive.length < 2) out = [];
    else if (same) {
      out = [];
      tie = true;
    } else out = [low.userId];
  }

  const result: EliminationResult = { round, out, forfeit, tie };
  let players = g.players.map((p) => {
    if (!out.includes(p.userId)) return { ...p, inRound: null };
    const log = forfeit
      ? withEliminationRound(p, { round, won: false, userWins: 0, cpuWins: 0, gap: 0, forfeit: true }).log
      : p.log;
    return { ...p, log, status: "out" as const, outRound: round, inRound: null };
  });
  const left = players.filter((p) => p.status === "playing");
  const done = left.length <= 1;
  if (done) {
    players = players.map((p) => (p.status === "playing" ? { ...p, status: "cleared" as const } : p));
    return {
      gauntlet: { ...g, players, deadline: null, elimination: { ...el, results: [...el.results, result] } },
      done,
      result,
    };
  }

  const tier = eliminationTier(left.length, el.field);
  const rounds = [...g.rounds];
  const category = el.randomPools ? (rounds[round]?.category ?? opts.pickPool()) : rounds[0].category;
  rounds[round] = { category, difficulty: tier.difficulty };
  return {
    gauntlet: {
      ...g,
      rounds,
      players,
      deadline: new Date(opts.now + el.roundHours * 3600_000).toISOString(),
      elimination: { ...el, round: round + 1, results: [...el.results, result] },
    },
    done,
    result,
  };
}

/** The tier of an elimination round (the one stored on its spec). */
export const eliminationRoundTier = (g: GauntletState, round: number) =>
  GAUNTLET_TIERS.find((t) => t.difficulty === g.rounds[round - 1]?.difficulty) ?? tierOf(round);

/**
 * Sort key, larger is better: the winner, then those still in (by their score
 * in the last closed round, so an open round's scores don't leak), then by how
 * late they went out.
 */
function eliminationKey(e: GauntletEntry, closed: number): number[] {
  if (e.status === "cleared") return [3, 0, 0];
  if (e.status === "playing") {
    const last = [...e.log].reverse().find((l) => !l.forfeit && l.round <= closed);
    return [2, 0, last?.score ?? 0];
  }
  const l = e.log.find((x) => x.round === e.outRound);
  return [1, e.outRound ?? 0, l?.forfeit ? -1 : (l?.score ?? 0)];
}

/** Elimination standings, best first, with places (GMs out together share one). */
export function eliminationStandings(
  players: GauntletEntry[],
  closedRounds = Infinity,
): (GauntletEntry & { place: number })[] {
  const key = (e: GauntletEntry) => eliminationKey(e, closedRounds);
  const sorted = [...players].sort((a, b) => compareKeys(key(a), key(b)));
  const out: (GauntletEntry & { place: number })[] = [];
  sorted.forEach((e, i) => {
    const prev = out[i - 1];
    const tied = prev && prev.status === "out" && e.status === "out" && compareKeys(key(prev), key(e)) === 0;
    out.push({ ...e, place: tied ? prev.place : i + 1 });
  });
  return out;
}

/**
 * Rounds of The Cut a GM got through: every closed round for the last one
 * standing (or anyone still in), every round before the one he went out in
 * otherwise. A round that ended in a dead-even tie (nobody out) counts.
 */
export function cutRoundsSurvived(g: GauntletState, e: GauntletEntry): number {
  const closed = g.elimination?.results.length ?? 0;
  return e.status === "out" ? Math.max(0, (e.outRound ?? 1) - 1) : closed;
}

/** Standings for either format. */
export const standingsOf = (g: GauntletState) =>
  isElimination(g) ? eliminationStandings(g.players, g.elimination.results.length) : gauntletStandings(g.players);
