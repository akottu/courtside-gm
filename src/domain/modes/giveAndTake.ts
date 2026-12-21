/**
 * Give and Take: five pairs, one at each position (PG, SG, SF, PF, C), coming
 * up one at a time in a random order. Nobody sees a pair before it's up, only
 * which positions are still to come. Both GMs bid blind on each pair in turn
 * ($25 each, a pass is $0). The higher bid pays and gets the better player of
 * the pair; the other player goes to the other side for free. Equal bids go
 * to the GM with more money left, and a coin flip if that's equal too. Every
 * pair fills one spot on each roster, so what a pair is worth is the gap
 * between its two players, and what's left over at the end is worth nothing.
 *
 * On the shared engine each pair is one stand-in Player in the pool (the
 * better player's look, both names) and DraftState.giveTake holds the real
 * pairs; resolveRound (src/domain/draft/draft) settles each one.
 */
import { createModeDraft, type DraftState, type HistoryEntry } from "@/domain/draft/draft";
import { onePerPlayer } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import { random } from "@/domain/rng";
import { ROSTER_POSITIONS, ROSTER_SIZE, type Player, type Side } from "@/domain/types";
import type { CpuDifficulty } from "@/domain/cpu/cpu";

export const GIVE_TAKE_MODE = "give-and-take";
/** One pair at each position. */
export const GIVE_TAKE_PAIRS = ROSTER_SIZE;
/** Stand-in ids for pairs, far above any real player id (Package Deal's are 900,000+). */
const PAIR_ID_BASE = 920_000;

export interface GiveTakePair {
  /** The stand-in's id. */
  id: number;
  /** The roster spot both players go to (0 = PG … 4 = C). */
  slot: number;
  position: string;
  /** The winner's: the higher-rated of the two (on a tie in rating, the one drawn first). */
  better: Player;
  /** The other side's. */
  worse: Player;
}

export interface GiveTakeState {
  pairs: Record<number, GiveTakePair>;
}

/** The pair a stand-in is for. */
export function giveTakePairOf(state: Pick<DraftState, "giveTake">, id: number): GiveTakePair | null {
  return state.giveTake?.pairs[id] ?? null;
}

/** The rating gap in a pair: what winning it is worth on the court, before chemistry. */
export const pairGap = (pair: GiveTakePair) => pair.better.rating - pair.worse.rating;

/**
 * The five pairs for a pool, seeded, in the order they come up (random, not PG
 * to C): two players at each position, natural there if the pool has them (his
 * first position), else any who can play it, else anyone left. Null when the
 * pool has fewer than ten different players.
 */
export function drawGiveTakePairs(poolId: string): GiveTakePair[] | null {
  const all = [...onePerPlayer(getPool(poolId))];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random(`give-take-shuffle:${poolId}:${i}`) * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const used = new Set<number>();
  const pairs: GiveTakePair[] = [];
  ROSTER_POSITIONS.forEach((position, slot) => {
    const free = all.filter((p) => !used.has(p.id));
    const natural = free.filter((p) => p.positions[0] === position);
    const able = free.filter((p) => p.positions[0] !== position && p.positions.includes(position));
    const rest = free.filter((p) => !p.positions.includes(position));
    const [a, b] = [...natural, ...able, ...rest];
    if (!a || !b) return;
    used.add(a.id);
    used.add(b.id);
    const [better, worse] = b.rating > a.rating ? [b, a] : [a, b];
    pairs.push({ id: PAIR_ID_BASE + slot, slot, position, better, worse });
  });
  if (pairs.length !== GIVE_TAKE_PAIRS) return null;
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(random(`give-take-order:${poolId}:${i}`) * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs;
}

/** One Player standing in for a pair on the board: the better player's look, both names. */
function standIn(pair: GiveTakePair): Player {
  return {
    id: pair.id,
    name: `${pair.better.name} or ${pair.worse.name}`,
    number: pair.better.number,
    positions: [pair.position],
    era: pair.better.era,
    teams: pair.better.teams,
    rating: pair.better.rating,
    accolades: [],
    categories: pair.better.categories,
  };
}

/** A new Give and Take draft against the CPU. Must run inside the game's seed. */
export function createGiveTakeDraft(poolId: string, difficulty: CpuDifficulty): DraftState {
  const pairs = drawGiveTakePairs(poolId);
  if (!pairs) throw new Error(`${poolId} has too few players for Give and Take (${GIVE_TAKE_PAIRS * 2} needed).`);
  const draft = createModeDraft({
    category: poolId,
    pool: pairs.map(standIn),
    difficulty,
    mode: GIVE_TAKE_MODE,
  });
  return { ...draft, giveTake: { pairs: Object.fromEntries(pairs.map((p) => [p.id, p])) } };
}

/** How a pair went: who won it, at what price, and how (outbid, more money left, or a coin flip). */
export interface PairOutcome {
  winner: Side;
  price: number;
  how: "bid" | "money" | "flip";
}

/**
 * The pairs that are up or have been, in the order they came up, with how each
 * went once it's been bid on (from the draft's history). Pairs still to come
 * aren't in it: see giveTakeToCome.
 */
export function giveTakeBoard(
  state: Pick<DraftState, "giveTake" | "pool" | "history" | "currentPlayer">,
): { pair: GiveTakePair; outcome: PairOutcome | null; current: boolean }[] {
  const byPair = new Map<number, HistoryEntry>(state.history.map((h) => [h.player.id, h]));
  return state.pool.flatMap((standInPlayer) => {
    const pair = giveTakePairOf(state, standInPlayer.id);
    if (!pair) return [];
    const h = byPair.get(pair.id);
    const current = state.currentPlayer?.id === pair.id;
    if (!h && !current) return [];
    const outcome: PairOutcome | null =
      h && h.winner
        ? { winner: h.winner, price: h.amountPaid, how: h.coinFlip ? "flip" : h.moneyTie ? "money" : "bid" }
        : null;
    return [{ pair, outcome, current }];
  });
}

/**
 * The positions of the pairs still to come, PG to C whatever order they'll
 * come up in: what a GM may know about them.
 */
export function giveTakeToCome(state: Pick<DraftState, "giveTake" | "queue">): string[] {
  return state.queue
    .flatMap((p) => {
      const pair = giveTakePairOf(state, p.id);
      return pair ? [pair] : [];
    })
    .sort((a, b) => a.slot - b.slot)
    .map((pair) => pair.position);
}
