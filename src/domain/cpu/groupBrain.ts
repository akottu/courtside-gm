/**
 * The CPU for group drafts played a player at a time (Playoff Run: up to 8
 * GMs, one pool, then a bracket).
 *
 *  - Every level bids with the tested group bid (classicGroupBid), plus the
 *    1v1 brain's habits for its level: misjudging players, sloppy bids and,
 *    for a Rookie, spending big on whoever comes up first (src/domain/cpu/cpuBrain).
 *  - Hall of Fame and Legend also look ahead: they imagine what all the
 *    rivals might bid, try each bid that would top them, play the rest of
 *    the draft out for each, and keep the best. A finished draft is scored
 *    by how the team would fare against each of the others (the bracket is
 *    seeded by team rating, every round a series with the same luck as 1v1).
 *    With seven rivals that needs many imagined drafts to pay off, so only
 *    the top two levels do it.
 *
 * Sealed group lists keep the tested sealed styles (src/domain/cpu/cpu
 * generateCpuSealedList): a look-ahead version did worse in testing.
 */
import { gauss, hash, normalQuantile, skillAt, sharpnessOf, stream, type Skill } from "./cpuBrain";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { getCpuBid, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "./cpu";
import { GROUP_STRATEGY } from "./cpuStrategies";
import { groupInStyle } from "./cpuStyles";
import {
  groupBidders,
  groupCurrentPlayer,
  groupOwing,
  groupOpenSlots,
  resolveGroupRound,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { luckWinProbability } from "@/domain/simulation/luck";
import { withSeed } from "@/domain/rng";
import { teamCpuBid } from "@/domain/pvp/tagTeam";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, RosterEntry } from "@/domain/types";

/** A typical spread for a group pool's teams (src/domain/simulation/luck): the scoring only needs to rank outcomes. */
const GROUP_SPREAD = 9;

const tierOf = (d: CpuDifficulty | undefined): CpuTier => normalizeDifficulty(d ?? "starter") as CpuTier;

/**
 * What a level has learned works in a round-by-round group draft
 * (scripts/cpu/group-learn.ts): how much it bids overall, how much more on
 * players above the pool's average (or less, for depth), and how many spots'
 * worth of money it will put into one player before its last spot.
 */
export interface GroupStrategy {
  greed: number;
  star: number;
  cap: number;
}
export const DEFAULT_GROUP_STRATEGY: GroupStrategy = { greed: 1, star: 0, cap: 2.2 };

let testGroupStrategy: GroupStrategy | null = null;
/** The group learner tries out a strategy on a seat until it's set back to null. */
export function setTestGroupStrategy(strategy: GroupStrategy | null): void {
  testGroupStrategy = strategy;
}

let lookAheadOn = true;
/** The group learner turns the top levels' look-ahead off to try strategies quickly (their quick bid is what it shapes). */
export function setGroupLookAhead(on: boolean): void {
  lookAheadOn = on;
}

/** Which mode's learned strategies a round-by-round group draft plays: Tag Team's teams, else Playoff Run's. */
const groupModeOf = (state: GroupState) => (state.teams ? "tag-team" : "playoff-run");

export function groupStrategyFor(mode: string, tier: CpuTier): GroupStrategy {
  return testGroupStrategy ?? groupInStyle(tier, GROUP_STRATEGY[mode]?.[tier] ?? DEFAULT_GROUP_STRATEGY);
}
const skillOf = (tier: CpuTier): Skill => skillAt(sharpnessOf("standard", tier));

/** The draft as this CPU sees it: every rating off by its own fixed misjudgment. */
function perceive(state: GroupState, eye: number, key: string): GroupState {
  if (eye <= 0) return state;
  const seen = new Map<number, Player>();
  const see = (p: Player): Player => {
    let q = seen.get(p.id);
    if (!q) {
      q = { ...p, rating: p.rating + eye * gauss(`${key}:eye:${p.id}`) };
      seen.set(p.id, q);
    }
    return q;
  };
  const entry = (e: RosterEntry | null) => (e ? { ...e, player: see(e.player) } : null);
  return {
    ...state,
    pool: state.pool.map(see),
    ...(state.queue ? { queue: state.queue.map(see) } : {}),
    seats: state.seats.map((s) => ({
      ...s,
      roster: s.roster.map(entry),
      ...(s.pending ? { pending: s.pending.map((e) => entry(e) as RosterEntry) } : {}),
    })),
  };
}

/** How this seat's finished team fares against the field: its average chance against each other team. */
export function groupSeatValue(state: GroupState, seat: number): number {
  const strength = state.seats.map((s) => {
    const roster = [...s.roster];
    for (const e of s.pending ?? []) {
      const i = roster.findIndex((x) => !x);
      if (i >= 0) roster[i] = e;
    }
    return teamStrength(roster) + chemistryBoost(roster, state.category);
  });
  let total = 0;
  for (let j = 0; j < strength.length; j++) {
    if (j !== seat) total += luckWinProbability(strength[seat] - strength[j], GROUP_SPREAD);
  }
  return total / Math.max(1, strength.length - 1);
}

/**
 * The tested group bid (the 1v1 bidding style at this level, sized for a
 * table of rivals: it reads the richest rival, and never puts more than ~2
 * spots' worth into one player until its last spot). The brain plays the
 * rest of the draft out with it, and the levels without look-ahead use it.
 */
export function classicGroupBid(
  state: GroupState,
  seat: number,
  difficulty: CpuDifficulty,
  strat: GroupStrategy = DEFAULT_GROUP_STRATEGY,
): GroupAction {
  const player = groupCurrentPlayer(state);
  if (!player) return { passed: true, amount: 0 };
  const bidders = groupBidders(state);
  const queue = state.queue ?? [];
  const poolAvgRating = queue.reduce((sum, p) => sum + p.rating, 0) / Math.max(1, queue.length);
  const rivals = bidders.filter((s) => s !== seat);
  const budget = state.seats[seat].budget;
  const slots = groupOpenSlots(state, seat);
  const d = getCpuBid({
    player,
    budget,
    slotsRemaining: slots,
    opponentSlotsRemaining: Math.max(0, ...rivals.map((s) => groupOpenSlots(state, s))),
    opponentBudget: Math.max(0, ...rivals.map((s) => state.seats[s].budget)),
    poolAvgRating,
    cpuRoster: state.seats[seat].roster,
    category: state.category,
    difficulty,
  });
  if (d.passed) return { passed: true, amount: 0 };
  const lean = Math.exp(strat.star * Math.max(-1, Math.min(1, (player.rating - poolAvgRating) / 10)));
  const amount = Math.round(d.amount * strat.greed * lean);
  const cap = slots <= 1 ? budget : Math.ceil((budget / slots) * strat.cap);
  return { passed: false, amount: Math.max(0, Math.min(amount, cap, budget)) };
}

/** Everyone still drafting bids quickly until the draft is over; scored for `seat`. */
function rollout(start: GroupState, seat: number, rnd: () => number): number {
  let s = start;
  for (let guard = 0; guard < 200 && !s.done; guard++) {
    const actions: Record<number, GroupAction> = {};
    for (const b of groupBidders(s)) {
      const z = normalQuantile(Math.min(0.999, Math.max(0.001, rnd())));
      const a = classicGroupBid(s, b, "superstar");
      actions[b] = a.passed
        ? a
        : { passed: false, amount: Math.max(0, Math.min(s.seats[b].budget, Math.round(a.amount * Math.exp(0.3 * z)))) };
    }
    s = resolveGroupRound(s, actions);
  }
  return s.done ? groupSeatValue(s, seat) : 0.5;
}

function searchBid(state: GroupState, seat: number, samples: number, key: string, strat: GroupStrategy): GroupAction {
  const rivals = groupBidders(state).filter((s) => s !== seat);
  const base = Object.fromEntries(rivals.map((r) => [r, classicGroupBid(state, r, "superstar")]));
  // Scenarios: every rival's bid, each a little off its quick estimate.
  const scenarios = Array.from({ length: samples }, (_, k) => {
    const rnd = stream(hash(`${key}:scene:${k}`));
    return Object.fromEntries(
      rivals.map((r) => {
        const b = base[r];
        if (b.passed) return [r, b];
        // Stratified per rival, in a different order for each, so the scenarios cover the range.
        const z = normalQuantile((((k + Math.floor(rnd() * samples)) % samples) + 0.5) / samples);
        const amount = Math.max(0, Math.min(state.seats[r].budget, Math.round(b.amount * Math.exp(0.5 * z))));
        return [r, { passed: false, amount }];
      }),
    ) as Record<number, GroupAction>;
  });
  const budget = state.seats[seat].budget;
  const cap = Math.min(budget, Math.max(0, ...rivals.map((r) => state.seats[r].budget)) + 1);
  const amounts = new Set<number>([0]);
  for (const sc of scenarios) {
    const top = Math.max(-1, ...Object.values(sc).map((a) => (a.passed ? -1 : a.amount)));
    if (top + 1 <= cap) amounts.add(top + 1);
  }
  const quick = classicGroupBid(state, seat, "legend", strat);
  if (!quick.passed) amounts.add(Math.min(cap, quick.amount));
  const options: GroupAction[] = [
    { passed: true, amount: 0 },
    ...Array.from(amounts).map((amount) => ({ passed: false, amount })),
  ];

  const memo = new Map<string, number>();
  let best = options[1];
  let bestValue = -Infinity;
  for (const mine of options) {
    let total = 0;
    scenarios.forEach((sc, k) => {
      const next = resolveGroupRound(state, { ...sc, [seat]: mine });
      const last = next.history[next.history.length - 1];
      const id = `${k}|${last?.winner}|${last?.amountPaid}|${last?.how}`;
      let v = memo.get(id);
      if (v === undefined) {
        v = rollout(next, seat, stream(hash(`${key}:roll:${k}`)));
        memo.set(id, v);
      }
      total += v;
    });
    const value = total / scenarios.length - (mine.passed ? 0 : mine.amount * 1e-6);
    if (value > bestValue) {
      bestValue = value;
      best = mine;
    }
  }
  return best;
}

/** A CPU seat's bid on the player up now, in a round-by-round group draft. */
export function groupBrainBid(state: GroupState, seat: number, difficulty?: CpuDifficulty): GroupAction {
  const player = groupCurrentPlayer(state);
  const budget = state.seats[seat]?.budget ?? 0;
  if (!player) return { passed: true, amount: 0 };
  if (budget <= 0) return { passed: false, amount: 0 };
  const tier = tierOf(difficulty);
  const skill = skillOf(tier);
  const key = `group:${tier}:${seat}:${state.pool.map((p) => p.id).join(".")}`;
  const strat = groupStrategyFor(groupModeOf(state), tier);
  const seen = perceive(state, skill.eye, key);
  const moment = `${key}:${state.history.length}:${player.id}`;
  // With seven rivals the look-ahead needs many imagined drafts to beat the
  // tested group bid, so only the top two levels use it (Legend with the most).
  // A bigger field (a 16-GM Playoff Run) makes each imagined draft longer, so it imagines fewer.
  const field = Math.min(1, (8 / state.seats.length) ** 1.5);
  const lookAhead = lookAheadOn ? Math.round((tier === "legend" ? 32 : tier === "hall-of-fame" ? 16 : 0) * field) : 0;
  let action = withSeed(moment, () =>
    lookAhead > 0 ? searchBid(seen, seat, lookAhead, moment, strat) : classicGroupBid(seen, seat, tier, strat),
  );
  if (!action.passed && skill.rush > 0) {
    const size = state.seats[seat].roster.length;
    const factor = Math.exp(skill.rush * ((2 * groupOpenSlots(state, seat)) / size - 1));
    action = { passed: false, amount: Math.round((action.amount + 1) * factor - 1) };
  }
  if (!action.passed && skill.waste > 0) {
    const z = gauss(`${moment}:waste`);
    action = { passed: false, amount: Math.round((action.amount + 0.5) * Math.exp(skill.waste * z) - 0.5) };
  }
  return action.passed
    ? action
    : { passed: false, amount: Math.max(0, Math.min(budget, mostToWinGroup(state, seat), action.amount || 0)) };
}

/**
 * The most a seat ever needs to bid on the player up: one more than the
 * richest other GM still bidding can, which wins outright (or, in Read the
 * Room, is the top bid, never the middle one unless it's the only one).
 * GMs with no money left bid $0, so $1 beats them.
 */
export function mostToWinGroup(state: GroupState, seat: number): number {
  const rivals = groupBidders(state).filter((s) => s !== seat);
  if (rivals.length === 0) return 0;
  return Math.max(0, ...rivals.map((s) => state.seats[s].budget)) + 1;
}

/**
 * Read the Room: the room as a CPU at `seat` reads it on the player up: its own
 * plain group bid (null if it would pass) and every bid it expects in, its
 * own included (the others bidding the plain way, passes left out), low to
 * high, with the middle one. Sharper levels misread players less.
 */
export function readTheRoom(
  state: GroupState,
  seat: number,
  difficulty?: CpuDifficulty,
): { own: number | null; room: number[]; middle: number | null } {
  const player = groupCurrentPlayer(state);
  if (!player || !state.seats[seat]) return { own: null, room: [], middle: null };
  const tier = tierOf(difficulty);
  const key = `room:${tier}:${seat}:${state.pool.map((p) => p.id).join(".")}`;
  const seen = perceive(state, skillOf(tier).eye, key);
  return withSeed(`${key}:${state.history.length}:${player.id}`, () => {
    const mine = classicGroupBid(seen, seat, tier, groupStrategyFor("playoff-run", tier));
    if (mine.passed) return { own: null, room: [], middle: null };
    const room = groupOwing(seen)
      .filter((s) => s !== seat)
      .map((s) => classicGroupBid(seen, s, "starter"))
      .filter((b) => !b.passed)
      .map((b) => b.amount);
    room.push(mine.amount);
    room.sort((a, b) => a - b);
    return { own: mine.amount, room, middle: room[Math.floor((room.length - 1) / 2)] };
  });
}

/**
 * Read the Room, a player at a time: the middle bid wins, so the top bid is no
 * better than the bottom one. A CPU that wants the player bids what it reads
 * as the middle of the room (readTheRoom); one that doesn't want him, or reads
 * the middle as far past what he's worth to it, passes. Below Legend the bid
 * wanders a little from its read.
 */
export function roomBrainBid(state: GroupState, seat: number, difficulty?: CpuDifficulty): GroupAction {
  const player = groupCurrentPlayer(state);
  const budget = state.seats[seat]?.budget ?? 0;
  if (!player || budget <= 0) return { passed: true, amount: 0 };
  const tier = tierOf(difficulty);
  const { own, middle } = readTheRoom(state, seat, tier);
  // Worth chasing only if the middle isn't far past what he's worth to it.
  if (own === null || middle === null || middle > own * 2 + 2) return { passed: true, amount: 0 };
  const z = gauss(`room:${tier}:${seat}:${state.history.length}:${player.id}:waste`);
  const amount = Math.round((middle + 0.5) * Math.exp(skillOf(tier).waste * z) - 0.5);
  return { passed: false, amount: Math.max(0, Math.min(budget, mostToWinGroup(state, seat), amount)) };
}

/**
 * What a CPU-played seat does on the player up now, in any round-by-round
 * group draft: in Tag Team its share of the team's bid, in Read the Room a bid
 * for the middle, otherwise its plain group bid.
 */
export function cpuGroupAction(state: GroupState, seat: number, difficulty?: CpuDifficulty): GroupAction {
  if (state.teams) return teamCpuBid(state, seat, (view, team) => groupBrainBid(view, team, difficulty));
  if (state.rule === "median") return roomBrainBid(state, seat, difficulty);
  return groupBrainBid(state, seat, difficulty);
}
