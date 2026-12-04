import { isBot } from "./bots";
import { RATING_K, RATING_START, ratingChange } from "./rating";
import type { DraftState } from "@/domain/draft/draft";
import { flipPerspective } from "@/domain/draft/draft";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { GameModeId } from "@/domain/modes/modes";
import type { CategoryId, Side } from "@/domain/types";

/**
 * Head-to-head match types and pure helpers, shared by the server route and
 * the match screen. In a match's stored state the host plays the "user" side
 * and the guest the "cpu" side; the guest's screen flips it so every view
 * reads as "you vs opponent".
 */

export type MatchStatus = "waiting" | "active" | "done" | "forfeit" | "cancelled";

/**
 * sealed: each player submits bids on the whole pool in one turn; the draft
 * then resolves top to bottom in pool order. rounds: one player at a time.
 */
export type MatchFormat = "sealed" | "rounds" | "live";
export type Visibility = "private" | "public";

/** Live 1v1: seconds on the shot clock for each round (the default). */
export const LIVE_BID_SECONDS = 24;
/** Shot clock choices for live games. */
export const SHOT_CLOCK_OPTIONS = [12, 24, 45] as const;
export function shotClockOf(match: Pick<MatchRow, "shot_clock">): number {
  return SHOT_CLOCK_OPTIONS.includes(match.shot_clock as (typeof SHOT_CLOCK_OPTIONS)[number])
    ? (match.shot_clock as number)
    : LIVE_BID_SECONDS;
}
/** Live 1v1: seconds to pick a roster slot for a player you won. */
export const LIVE_PLACE_SECONDS = 8;
/** Live group: minutes everyone has to lock in their list once it starts. */
export const LIVE_LIST_MINUTES = 3;
/** Async games (1v1 and group): how long each player has to make a move. */
export const ASYNC_MOVE_HOURS = 24;
export const ASYNC_MOVE_MS = ASYNC_MOVE_HOURS * 60 * 60 * 1000;
/** Open live games older than this drop off the Online lobby (the host has likely left). */
export const LIVE_LOBBY_MS = 15 * 60 * 1000;
/** Open async games stay listed this long. */
export const ASYNC_LOBBY_MS = 14 * 24 * 60 * 60 * 1000;
/** Games a player may have open and waiting for players at once (head-to-head and group, hosted). */
export const MAX_WAITING_GAMES = 10;

/** One line of a sealed list. */
export interface SealedBid {
  player_id: number;
  passed: boolean;
  amount: number;
}

export interface MatchRow {
  id: string;
  code: string;
  category: CategoryId;
  /** The rated game mode (null on matches from before modes = standard). */
  mode?: GameModeId | null;
  /** Live only: seconds per bid (null = the 24s default). */
  shot_clock?: number | null;
  /** X-Factor (Custom Games only): traits on every player; never rated. */
  xfactor?: boolean | null;
  /** A direct challenge: only this player may join, and they can decline. */
  invitee_id?: string | null;
  format: MatchFormat;
  visibility: Visibility;
  /** When the current move is due: the shot clock (live) or the daily clock (async). */
  round_deadline: string | null;
  /** Attached by the server from match_secrets; never readable by players. */
  seed?: string;
  host_id: string;
  guest_id: string | null;
  host_name: string;
  guest_name: string | null;
  status: MatchStatus;
  state: DraftState | null;
  turn: number;
  host_bid_in: boolean;
  guest_bid_in: boolean;
  /** Live only: each player has tapped Ready; the clock starts once both have. */
  host_ready: boolean;
  guest_ready: boolean;
  /** Missed move clocks in a row; the CPU takes over a seat at MISSES_TO_TAKEOVER. */
  host_misses: number;
  guest_misses: number;
  /** The CPU is playing this seat until its owner makes a move again. */
  host_cpu: boolean;
  guest_cpu: boolean;
  /** Host's point of view. `recap` is the one shared AI recap, once written. */
  series: (SeriesResult & { recap?: MatchRecap }) | null;
  winner_id: string | null;
  host_rating_change: number | null;
  guest_rating_change: number | null;
  /** The rating each side ended on (db/schema/04-matches.sql; absent on older games). */
  host_rating_after?: number | null;
  guest_rating_after?: number | null;
  version: number;
  last_move_at: string;
  created_at: string;
}

/** Abandoned after this long without a move, the waiting player may claim the win. */
export const FORFEIT_AFTER_MS = 72 * 60 * 60 * 1000;
/** src/domain/pvp/rating: one scale and K for every rated game. */
export const ELO_K = RATING_K;
export const ELO_START = RATING_START;

export function sideOf(match: Pick<MatchRow, "host_id" | "guest_id">, userId: string): Side | null {
  if (userId === match.host_id) return "user";
  if (userId === match.guest_id) return "cpu";
  return null;
}

/** Which sides still owe a move right now. */
export function sidesOwing(match: Pick<MatchRow, "status" | "state" | "host_bid_in" | "guest_bid_in">): Side[] {
  if (match.status !== "active" || !match.state) return [];
  // Bidding War: whoever's turn it is in the auction.
  if (match.state.phase === "bidding" && match.state.war) {
    const w = match.state.war;
    return w.out[w.turn] ? [] : [w.turn];
  }
  if (match.state.phase === "bidding") {
    // A side with no money left bids $0 automatically, so it never owes a bid.
    const owing: Side[] = [];
    if (!match.host_bid_in && match.state.userBudget > 0) owing.push("user");
    if (!match.guest_bid_in && match.state.cpuBudget > 0) owing.push("cpu");
    return owing;
  }
  if ((match.state.phase === "placing" || match.state.phase === "stealing") && match.state.pendingSide)
    return [match.state.pendingSide];
  // Nomination: whoever's turn it is to put a player up.
  if (match.state.phase === "nominating" && match.state.nomination) return [match.state.nomination.next];
  return [];
}

export function isMyMove(match: MatchRow, userId: string): boolean {
  const side = sideOf(match, userId);
  return side !== null && sidesOwing(match).includes(side);
}

/**
 * Whether this player may call time on the current move. Live: anyone, once
 * the shot clock is out. Async: only someone who isn't the one late, so a
 * player who's late can still move until the other side calls it.
 */
export function canCallTime(match: MatchRow, userId: string, now = Date.now()): boolean {
  const side = sideOf(match, userId);
  if (!side || match.status !== "active" || !match.round_deadline) return false;
  if (now < new Date(match.round_deadline).getTime()) return false;
  const owing = sidesOwing(match);
  if (owing.length === 0) return false;
  return match.format === "live" || !owing.includes(side);
}

/**
 * Whether `userId` may claim the win: their opponent owes a move and 72 hours
 * have passed since the last one. If both owe a move, the first player back may
 * claim (decided 2026-12-03), so a match where neither moves can still end.
 */
export function canClaimForfeit(match: MatchRow, userId: string, now = Date.now()): boolean {
  const side = sideOf(match, userId);
  if (!side || match.status !== "active") return false;
  const opponent: Side = side === "user" ? "cpu" : "user";
  return sidesOwing(match).includes(opponent) && now - new Date(match.last_move_at).getTime() >= FORFEIT_AFTER_MS;
}

/**
 * Elo change for the first player, given scoreA = 1 (A won) or 0 (A lost).
 * `handicapA` (Elo points) is added to A's rating for the expected result
 * only: Deficit's short side gets a negative one, so beating the odds pays
 * more and losing costs less.
 */
export function eloChange(ratingA: number, ratingB: number, scoreA: 0 | 1, k = ELO_K, handicapA = 0): number {
  return ratingChange(ratingA, ratingB, scoreA === 1, k, handicapA);
}

/** The match's mode, defaulting older matches to Standard. */
export const matchMode = (match: Pick<MatchRow, "mode">): GameModeId => match.mode ?? "standard";

/** Missed clocks in a row before the CPU plays a seat: a day each async, seconds live. */
export function missesToTakeover(format: MatchFormat): number {
  return format === "live" ? 3 : 2;
}

/** Sides the CPU is currently playing for. */
export function cpuSides(match: Pick<MatchRow, "host_cpu" | "guest_cpu">): Side[] {
  return [...(match.host_cpu ? (["user"] as Side[]) : []), ...(match.guest_cpu ? (["cpu"] as Side[]) : [])];
}

/**
 * Whether this player can call the match off with no rating change: their
 * opponent is the one holding it up and has gone quiet (missed a clock, is
 * being played by the CPU, or, for matches from before clocks, a day idle).
 */
export function canCallOff(match: MatchRow, userId: string, now = Date.now()): boolean {
  const side = sideOf(match, userId);
  if (!side || match.status !== "active") return false;
  const owing = sidesOwing(match);
  const opp: Side = side === "user" ? "cpu" : "user";
  if (owing.includes(side) || !owing.includes(opp)) return false;
  const oppMisses = opp === "user" ? match.host_misses : match.guest_misses;
  const oppCpu =
    (opp === "user" ? match.host_cpu : match.guest_cpu) && !isBot(opp === "user" ? match.host_id : match.guest_id);
  if ((oppMisses ?? 0) > 0 || oppCpu) return true;
  const idleSince = new Date(match.last_move_at).getTime();
  if (!match.round_deadline) return now - idleSince >= ASYNC_MOVE_MS;
  return match.format !== "live" && now >= new Date(match.round_deadline).getTime();
}

/** The AI recap of a finished match: written once, read by both players. */
export interface MatchRecap {
  text?: string;
  /** Someone is writing it (so the other device doesn't ask too). */
  pendingSince?: string;
  /** The model call failed; the template recap stands. */
  failed?: true;
}

/** How long a "writing the recap" claim holds before another device may retry. */
export const RECAP_CLAIM_MS = 60_000;

export function flipSeries(series: SeriesResult): SeriesResult {
  return {
    games: series.games.map((g) => ({
      game: g.game,
      userScore: g.cpuScore,
      cpuScore: g.userScore,
      userWin: !g.userWin,
      userHomeCourt: !g.userHomeCourt,
    })),
    userWins: series.cpuWins,
    cpuWins: series.userWins,
    winner: series.winner === "user" ? "cpu" : "user",
    ...(series.xfactor
      ? {
          xfactor: series.xfactor.map((g) =>
            g.map((e) => ({ ...e, side: e.side === "user" ? ("cpu" as const) : ("user" as const) })),
          ),
        }
      : {}),
  };
}

/** The match from one player's seat: their state and series read as "you". */
export function viewFor(match: MatchRow, userId: string) {
  const side = sideOf(match, userId);
  const flip = side === "cpu";
  return {
    side,
    opponentName: (flip ? match.host_name : match.guest_name) ?? "Opponent",
    state: match.state ? (flip ? flipPerspective(match.state) : match.state) : null,
    series: match.series ? (flip ? flipSeries(match.series) : match.series) : null,
    myBidIn: flip ? match.guest_bid_in : match.host_bid_in,
    opponentBidIn: flip ? match.host_bid_in : match.guest_bid_in,
    myRatingChange: flip ? match.guest_rating_change : match.host_rating_change,
    myRatingAfter: (flip ? match.guest_rating_after : match.host_rating_after) ?? null,
    myReady: flip ? match.guest_ready : match.host_ready,
    opponentReady: flip ? match.host_ready : match.guest_ready,
  };
}

/** The template recap says "the CPU"; in a match it should say who you played. */
export function personalizeRecap(text: string, opponentName: string): string {
  return text
    .replace(/\bThe CPU's\b/g, `${opponentName}'s`)
    .replace(/\bthe CPU's\b/g, `${opponentName}'s`)
    .replace(/\bThe CPU\b/g, opponentName)
    .replace(/\bthe CPU\b/g, opponentName)
    .replace(/\bCPU\b/g, opponentName);
}

// Unambiguous characters only (no 0/O, 1/I/L).
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeJoinCode(rand: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return code;
}

/** The pool in the order a sealed list resolves (current player first). */
export function sealedPoolOf(state: DraftState) {
  return state.currentPlayer ? [state.currentPlayer, ...state.queue] : [...state.queue];
}
