/**
 * Stock Market: the standard 5-man, $25 blind-bid draft, but ratings move.
 * The whole board is in view (not the order players come up in), and each
 * player carries a trend arrow. After every sale, MARKET_MOVERS random players
 * on the board (owned or not) move 1-4 points; a mover goes the way his arrow
 * points MARKET_TREND_HIT of the time, then gets a fresh arrow. At the closing
 * bell (the end of the draft) ratings freeze, and the series plays on the
 * closing ratings.
 *
 * Every player object in the draft carries his current rating, so the rest of
 * the game (team scores, the CPU, the series) needs nothing new. The history
 * keeps each player's rating when he was sold: what he was bought at.
 * Randomness comes from the game's seeded streams (must run inside a seed).
 */
import type { DraftState } from "@/domain/draft/draft";
import { random } from "@/domain/rng";
import type { Player, RosterEntry, Side } from "@/domain/types";

/** Players who move after each sale. */
export const MARKET_MOVERS = 2;
/** How far a move goes: 1 to 4 points. */
export const MARKET_MOVE_MIN = 1;
export const MARKET_MOVE_MAX = 4;
/** How often a mover goes the way his arrow points. */
export const MARKET_TREND_HIT = 2 / 3;
/** Ratings stay in this range. */
const RATING_FLOOR = 40;
const RATING_CAP = 99;

/** Which way a player's arrow points. */
export type Trend = 1 | -1;

/** One move on the ticker: who, by how much, to what, after which sale. */
export interface MarketTick {
  sale: number;
  playerId: number;
  name: string;
  delta: number;
  rating: number;
}

/** The market: opening ratings, each player's arrow, and every move so far. */
export interface MarketState {
  open: Record<number, number>;
  trend: Record<number, Trend>;
  ticks: MarketTick[];
}

const arrow = (key: string): Trend => (random(key) < 0.5 ? 1 : -1);

/** Opens the market on a fresh draft: opening ratings and a first arrow for everyone. Must run inside a seed. */
export function withMarket(state: DraftState): DraftState {
  return {
    ...state,
    market: {
      open: Object.fromEntries(state.pool.map((p) => [p.id, p.rating])),
      trend: Object.fromEntries(state.pool.map((p) => [p.id, arrow(`market:open:${p.id}`)])),
      ticks: [],
    },
  };
}

/** Every player in the draft with his rating set from `ratings` (rosters, the board, the player up). */
function reprice(state: DraftState, ratings: Map<number, number>): DraftState {
  const player = (p: Player): Player => {
    const r = ratings.get(p.id);
    return r === undefined || r === p.rating ? p : { ...p, rating: r };
  };
  const entry = (e: RosterEntry | null): RosterEntry | null => (e ? { ...e, player: player(e.player) } : null);
  return {
    ...state,
    pool: state.pool.map(player),
    queue: state.queue.map(player),
    currentPlayer: state.currentPlayer ? player(state.currentPlayer) : null,
    userRoster: state.userRoster.map(entry),
    cpuRoster: state.cpuRoster.map(entry),
    pendingEntry: entry(state.pendingEntry),
  };
}

/** Each player's rating right now. */
function currentRatings(state: Pick<DraftState, "pool">): Map<number, number> {
  return new Map(state.pool.map((p) => [p.id, p.rating]));
}

/**
 * The market moves after a sale: MARKET_MOVERS different players from the
 * board, each 1-4 points, the way his arrow points two times in three, then a
 * fresh arrow. Must run inside a seed.
 */
export function marketAfterSale(state: DraftState): DraftState {
  const m = state.market;
  if (!m) return state;
  const sale = state.history.length;
  const ratings = currentRatings(state);
  const ids = state.pool.map((p) => p.id);
  const movers: number[] = [];
  for (let i = 0; movers.length < Math.min(MARKET_MOVERS, ids.length) && i < 50; i++) {
    const id = ids[Math.floor(random(`market:${sale}:who:${i}`) * ids.length)];
    if (!movers.includes(id)) movers.push(id);
  }
  const trend = { ...m.trend };
  const ticks: MarketTick[] = [];
  for (const id of movers) {
    const size =
      MARKET_MOVE_MIN + Math.floor(random(`market:${sale}:size:${id}`) * (MARKET_MOVE_MAX - MARKET_MOVE_MIN + 1));
    const way = random(`market:${sale}:way:${id}`) < MARKET_TREND_HIT ? trend[id] : -trend[id];
    const before = ratings.get(id)!;
    const after = Math.max(RATING_FLOOR, Math.min(RATING_CAP, before + way * size));
    ratings.set(id, after);
    trend[id] = arrow(`market:${sale}:arrow:${id}`);
    const name = state.pool.find((p) => p.id === id)!.name;
    ticks.push({ sale, playerId: id, name, delta: after - before, rating: after });
  }
  return { ...reprice(state, ratings), market: { ...m, trend, ticks: [...m.ticks, ...ticks] } };
}

/**
 * What a player should close at, as the CPU reckons it: his rating now, plus
 * his arrow's lean if he moves before the bell (his next move is the only one
 * the arrow says anything about).
 */
export function expectedClose(state: DraftState, player: Player): number {
  const m = state.market;
  if (!m) return player.rating;
  const salesLeft = state.queue.length + (state.currentPlayer && state.phase === "bidding" ? 1 : 0);
  const n = Math.max(1, state.pool.length);
  const movesAtLeastOnce = 1 - (1 - Math.min(1, MARKET_MOVERS / n)) ** salesLeft;
  const lean = (2 * MARKET_TREND_HIT - 1) * ((MARKET_MOVE_MIN + MARKET_MOVE_MAX) / 2);
  return player.rating + movesAtLeastOnce * lean * (m.trend[player.id] ?? 0);
}

/** The draft as the CPU values it: everyone at his expected close. */
export function marketView(state: DraftState): DraftState {
  if (!state.market) return state;
  return reprice(state, new Map(state.pool.map((p) => [p.id, expectedClose(state, p)])));
}

/** A player's rating over the draft: the open, then after each of his moves. */
export function ratingPath(state: Pick<DraftState, "market">, playerId: number): number[] {
  const m = state.market;
  if (!m) return [];
  return [m.open[playerId], ...m.ticks.filter((t) => t.playerId === playerId).map((t) => t.rating)];
}

/**
 * A player's rating after every sale so far (the open first): one point per
 * sale, whether he moved or not, so every player's line shares the same rounds.
 */
export function ratingByRound(state: Pick<DraftState, "market">, playerId: number): number[] {
  const m = state.market;
  if (!m) return [];
  const sales = Array.from(new Set(m.ticks.map((t) => t.sale))).sort((a, b) => a - b);
  let rating = m.open[playerId];
  const path = [rating];
  for (const sale of sales) {
    for (const t of m.ticks) if (t.sale === sale && t.playerId === playerId) rating = t.rating;
    path.push(rating);
  }
  return path;
}

/** What `side` paid-for player's rating was when bought (from the history), or null. */
export function boughtAt(state: Pick<DraftState, "history">, side: Side, playerId: number): number | null {
  for (let i = state.history.length - 1; i >= 0; i--) {
    const h = state.history[i];
    if (h.player.id === playerId && h.winner === side) return h.player.rating;
  }
  return null;
}
