/**
 * Group Gauntlet: 2–8 GMs climb the same seven-round CPU ladder, one round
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
import { chemistryBoost } from "./chemistry";
import type { CpuDifficulty } from "./cpu";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  canUserBid,
  createModeDraft,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "./draft";
import { drawPool } from "./pools";
import { simulateSeries, teamStrength, type SeriesResult } from "./simulation";
import type { Roster } from "./types";

export const GAUNTLET_TIERS: { difficulty: CpuDifficulty; name: string; emoji: string; color: string }[] = [
  { difficulty: "rookie", name: "Rookie", emoji: "🌱", color: "#4ade80" },
  { difficulty: "pro", name: "Pro", emoji: "⚡", color: "#86efac" },
  { difficulty: "starter", name: "Starter", emoji: "🏀", color: "#fbbf24" },
  { difficulty: "all-star", name: "All-Star", emoji: "⭐", color: "#fcd34d" },
  { difficulty: "superstar", name: "Superstar", emoji: "💫", color: "#f87171" },
  { difficulty: "hall-of-fame", name: "Hall of Fame", emoji: "🏛️", color: "#ef4444" },
  { difficulty: "legend", name: "Legend", emoji: "👑", color: "#c084fc" },
];

export const GAUNTLET_ROUNDS = GAUNTLET_TIERS.length;

/** How long GMs have from the start to play their runs: Custom Game picks one; Online is always a week. */
export const GAUNTLET_HOURS_OPTIONS = [24, 48, 168] as const;
export const DEFAULT_GAUNTLET_HOURS = 48;
export const ONLINE_GAUNTLET_HOURS = 168;
export const isGauntletHours = (h: unknown): h is (typeof GAUNTLET_HOURS_OPTIONS)[number] =>
  (GAUNTLET_HOURS_OPTIONS as readonly unknown[]).includes(h);
export const hoursLabel = (h: number) => (h === 168 ? "1 week" : h % 168 === 0 ? `${h / 168} weeks` : `${h} hours`);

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
}

export interface GauntletEntry {
  userId: string;
  name: string;
  cpu: boolean;
  status: "playing" | "out" | "cleared";
  /** The round this GM has a draft open in, if any. */
  inRound: number | null;
  log: GauntletRoundLog[];
}

/** group_matches.gauntlet: the rounds (picked at create), then everyone's progress. */
export interface GauntletState {
  rounds: GauntletRoundSpec[];
  /** How long the runs stay open once it starts (48 on groups from before the choice). */
  hours?: number;
  players: GauntletEntry[];
  /** ISO time the runs close. Set at start. */
  deadline: string | null;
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
  return settleForUser(createModeDraft({ category: spec.category, pool: drawPool(spec.category), difficulty: spec.difficulty }));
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
    else if (s.phase === "bidding" && s.currentPlayer && !canUserBid(s)) s = submitUserAction(s, { passed: false, amount: 0 });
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
    if (state.phase !== "placing" || !state.placementOptions?.includes(move.slot)) throw new Error("That slot isn't open.");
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

export const isGauntletMove = (m: unknown): m is GauntletMove => {
  if (!m || typeof m !== "object") return false;
  const o = m as Record<string, unknown>;
  return typeof o.bid === "number" || o.pass === true || typeof o.slot === "number";
};

/** Team strength as the series sees it. */
export const gauntletStrength = (roster: Roster, category: string) => teamStrength(roster) + chemistryBoost(roster, category);

/** The series for a finished round and its log line. Must run inside the round's series seed. */
export function scoreGauntletRound(draft: DraftState, round: number): { series: SeriesResult; log: GauntletRoundLog } {
  const series = simulateSeries(draft.userRoster, draft.cpuRoster, draft.category, `ggnt-r${round}`);
  const gap = gauntletStrength(draft.userRoster, draft.category) - gauntletStrength(draft.cpuRoster, draft.category);
  return {
    series,
    log: { round, won: series.winner === "user", userWins: series.userWins, cpuWins: series.cpuWins, gap: Number(gap.toFixed(2)) },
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
