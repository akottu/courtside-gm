/**
 * The CPU in Give and Take (src/domain/modes/giveAndTake). Every pair fills a
 * spot on both rosters, so a pair is worth its swing: what the better player
 * adds over the other one, counted twice (once for the side that gets him,
 * once for the side that doesn't). The CPU sees only the pair up now, like
 * the player: it counts each pair still to come at the swing of a typical
 * pair from the pool, splits its money by swings and bids this pair's share.
 *
 * Levels differ the way they do everywhere (CPU_LADDER, brainSkill): a
 * weaker CPU misjudges ratings (its eye), spends too much on the first pairs
 * (its rush) and bids sloppily (its waste). The sharper ones also count
 * chemistry in the swing and never pay more than it takes to win: the other
 * side's money (equal bids go to the side with more left), or a dollar more.
 */
import type { BidAction, DraftState } from "@/domain/draft/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import type { GiveTakePair } from "@/domain/modes/giveAndTake";
import { eyeAt, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "./cpu";
import { brainSkill, gauss } from "./cpuBrain";
import { onePerPlayer } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import { ROSTER_SIZE, type Player, type Roster } from "@/domain/types";

/** From this sharpness on (All-Star and up), a CPU counts chemistry in a pair's swing. */
const CHEMISTRY_EYE = 0.6;
/** A swing this small (power points) isn't worth money. */
const NOTHING_SWING = 0.15;

/** The most this side ever needs to bid: the other side's money if it has less (ties go to more money), else one more. */
export function giveTakeMostToWin(state: Pick<DraftState, "userBudget" | "cpuBudget">): number {
  return state.cpuBudget > state.userBudget ? state.userBudget : state.userBudget + 1;
}

const typicalGaps = new Map<string, number>();

/**
 * The rating gap between two players drawn at random from a pool (the mean
 * absolute difference of its ratings): what the CPU expects of a pair it
 * hasn't seen yet.
 */
export function typicalPairGap(poolId: string): number {
  const known = typicalGaps.get(poolId);
  if (known !== undefined) return known;
  const ratings = onePerPlayer(getPool(poolId))
    .map((p) => p.rating)
    .sort((a, b) => a - b);
  const n = ratings.length;
  // Sorted, the i-th rating is above i others and below n - 1 - i: sum of |a - b| over all pairs, then the mean.
  const total = ratings.reduce((sum, r, i) => sum + r * (2 * i - (n - 1)), 0);
  const gap = n > 1 ? total / ((n * (n - 1)) / 2) : 0;
  typicalGaps.set(poolId, gap);
  return gap;
}

/** A roster with this player at the pair's spot (or nothing changed if it's taken). */
function withAt(roster: Roster, slot: number, player: Player): Roster {
  if (roster[slot]) return roster;
  const next = [...roster];
  next[slot] = { player, paid: 0, userBid: 0, cpuBid: 0 };
  return next;
}

/**
 * A pair's swing in team power: the better player over the other for both
 * sides (a fifth of the gap each), plus, for a CPU that looks, what each of
 * them does for each roster's chemistry.
 */
export function pairSwing(
  state: Pick<DraftState, "userRoster" | "cpuRoster" | "category">,
  pair: GiveTakePair,
  rating: (p: Player) => number,
  withChemistry: boolean,
): number {
  const gap = (2 * (rating(pair.better) - rating(pair.worse))) / ROSTER_SIZE;
  if (!withChemistry) return Math.max(0, gap);
  const chem = (roster: Roster, p: Player) => chemistryBoost(withAt(roster, pair.slot, p), state.category);
  const cpuGain = chem(state.cpuRoster, pair.better) - chem(state.cpuRoster, pair.worse);
  const userGain = chem(state.userRoster, pair.better) - chem(state.userRoster, pair.worse);
  return Math.max(0, gap + cpuGain + userGain);
}

/** The CPU side's bid on the pair up now. */
export function giveTakeBid(state: DraftState, difficulty?: CpuDifficulty): BidAction {
  const pairs = state.giveTake?.pairs;
  const current = state.currentPlayer ? pairs?.[state.currentPlayer.id] : undefined;
  if (!pairs || !current) return { passed: true };
  if (state.cpuBudget <= 0) return { passed: false, amount: 0 };

  const tier = normalizeDifficulty(difficulty ?? state.difficulty) as CpuTier;
  const skill = brainSkill("give-and-take", tier);
  const key = `${tier}:give-take:${state.category}:${state.pool.map((p) => p.id).join(".")}`;
  // Its own fixed misjudgment of each player, for the whole draft.
  const rating = (p: Player) => p.rating + skill.eye * gauss(`${key}:eye:${p.id}`);
  // Sharp enough (its eye no worse than an All-Star's) to count chemistry too.
  const sharp = skill.eye <= eyeAt(CHEMISTRY_EYE);

  // The pairs to come are unseen: each counts as a typical pair from the pool.
  const toCome = state.queue.filter((p) => pairs[p.id]).length;
  const swing = pairSwing(state, current, rating, sharp);
  const swings = [swing, ...Array<number>(toCome).fill((2 * typicalPairGap(state.category)) / ROSTER_SIZE)];
  const most = Math.min(state.cpuBudget, giveTakeMostToWin(state));
  // The last pair: anything left is worth nothing after it.
  if (swings.length === 1) return { passed: false, amount: swing < NOTHING_SWING ? 0 : most };
  if (swing < NOTHING_SWING) return { passed: false, amount: 0 };

  const total = swings.reduce((sum, s) => sum + s, 0);
  const share = total > 0 ? swing / total : 1 / swings.length;
  // A beginner's habit: too much on the first pairs up.
  const rush = 1 + skill.rush * ((swings.length - 1) / (ROSTER_SIZE - 1));
  const sloppy = Math.exp(0.5 * skill.waste * gauss(`${key}:waste:${state.history.length}`));
  const amount = Math.round(state.cpuBudget * share * rush * sloppy);
  return { passed: false, amount: Math.max(0, Math.min(most, amount)) };
}
