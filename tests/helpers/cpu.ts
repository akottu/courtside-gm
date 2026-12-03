// Starting-state builders for the CPU tests (tests/unit/cpu/): stand-in
// players, rosters, seeded bidding spots, Mystery drafts and group drafts
// played out by the CPU. Everything random runs inside `withSeed`.
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { CPU_TIER_IDS, getCpuBid, type CpuDecision, type CpuDifficulty } from "@/domain/cpu/cpu";
import { groupBrainBid } from "@/domain/cpu/groupBrain";
import { createModeDraft, type DraftState } from "@/domain/draft/draft";
import {
  createGroupDraft,
  groupOwing,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { drawPool, getPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster, type RosterEntry } from "@/domain/types";

export const ALL_PLAYERS = playersData as Player[];
export const CATEGORY = "modern-day";
export const POOL = getPool(CATEGORY);
export const LEGACY_IDS: CpuDifficulty[] = ["easy", "medium", "hard"];
export const ALL_DIFFICULTIES: CpuDifficulty[] = [...CPU_TIER_IDS, ...LEGACY_IDS];

/** A stand-in point guard: same id (so the same random draws) whatever the rating. */
const BASE = POOL.find((p) => p.positions[0] === "PG")!;
export const withRating = (rating: number, id = 90_000): Player => ({ ...BASE, id, rating });

export const emptyRoster = (size = ROSTER_SIZE): Roster => Array(size).fill(null);

export const entry = (player: Player, paid = 0): RosterEntry => ({ player, paid, userBid: paid, cpuBid: 0 });

/** A roster with `filled` slots taken (from the end, so the open slots come first). */
export function rosterWith(filled: number, pick: (i: number) => Player, size = ROSTER_SIZE): Roster {
  return Array.from({ length: size }, (_, i) =>
    i >= size - filled ? { player: pick(i), paid: 1, userBid: 0, cpuBid: 1 } : null,
  );
}

/** What any CPU bid must be: whole dollars, 0 to what it has, and a pass bids nothing. */
export function assertLegal(d: CpuDecision | GroupAction, budget: number, context: string) {
  assert.ok(Number.isInteger(d.amount), `whole dollars: ${context} → ${d.amount}`);
  assert.ok(d.amount >= 0, `never negative: ${context} → ${d.amount}`);
  assert.ok(d.amount <= Math.max(0, budget), `never over budget: ${context} → ${d.amount}`);
  if (d.passed) assert.equal(d.amount, 0, `a pass bids nothing: ${context}`);
}

/** One call to getCpuBid, with its level always set. */
export type BidSpot = Parameters<typeof getCpuBid>[0] & { difficulty: CpuDifficulty };

/** `count` varied bidding spots, the CPU against one opponent (every level, budget and roster state), the same ones every run. */
export function bidSpots(count: number, tag: string): BidSpot[] {
  return withSeed(`cpu-spots:${tag}`, () =>
    Array.from({ length: count }, (_, i): BidSpot => {
      const r = (k: string) => random(`spot:${i}:${k}`);
      const slotsRemaining = Math.floor(r("slots") * (ROSTER_SIZE + 1)); // 0..5
      return {
        player: POOL[Math.floor(r("player") * POOL.length)],
        budget: Math.floor(r("budget") * (STARTING_BUDGET + 1)), // 0..25
        slotsRemaining,
        opponentSlotsRemaining: Math.floor(r("oslots") * (ROSTER_SIZE + 1)),
        opponentBudget: Math.floor(r("obudget") * (STARTING_BUDGET + 1)),
        poolAvgRating: r("avg") < 0.2 ? undefined : 70 + r("avgv") * 25,
        cpuRoster: rosterWith(ROSTER_SIZE - slotsRemaining, (k) => POOL[(i * 7 + k * 13) % POOL.length]),
        category: CATEGORY,
        difficulty: ALL_DIFFICULTIES[i % ALL_DIFFICULTIES.length],
      };
    }),
  );
}

/** A level's bids on a player, one per seed, in an even first-pick spot (both sides $25, five slots). */
export function firstPickBids(difficulty: CpuDifficulty, rating: number, seeds = 300, poolAvgRating = 84) {
  return Array.from({ length: seeds }, (_, k) =>
    withSeed(`first-pick:${k}`, () =>
      getCpuBid({
        player: withRating(rating),
        budget: STARTING_BUDGET,
        slotsRemaining: ROSTER_SIZE,
        opponentBudget: STARTING_BUDGET,
        opponentSlotsRemaining: ROSTER_SIZE,
        poolAvgRating,
        cpuRoster: emptyRoster(),
        difficulty,
      }),
    ),
  );
}

/** Average amount (a pass counts as $0). */
export const meanBid = (ds: CpuDecision[]) => ds.reduce((sum, d) => sum + d.amount, 0) / ds.length;
export const passRate = (ds: CpuDecision[]) => ds.filter((d) => d.passed).length / ds.length;

// ── Mystery ─────────────────────────────────────────────────────────

/** A fresh Mystery draft against the CPU, before any bid. */
export const mysteryDraft = (seed: string, difficulty: CpuDifficulty = "starter", category = CATEGORY): DraftState =>
  withSeed(seed, () => createModeDraft({ category, pool: drawPool(category), difficulty, mode: "mystery" }));

// ── Group drafts ────────────────────────────────────────────────────

export const groupSeats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ userId: `cpu-${i}`, name: `CPU ${i}` }));

/** A round-by-round group draft with `n` seats, at its first player. */
export const groupStart = (seed: string, n: number, category = CATEGORY): GroupState =>
  withSeed(seed, () =>
    startGroupRounds(createGroupDraft(category as GroupState["category"], ALL_PLAYERS, groupSeats(n))),
  );

/** Plays a round-by-round group draft with every seat bid by the group CPU at its level (seat i plays tiers[i]). */
export function playGroup(seed: string, tiers: CpuDifficulty[], category = CATEGORY) {
  return withSeed(seed, () => {
    let s = startGroupRounds(
      createGroupDraft(category as GroupState["category"], ALL_PLAYERS, groupSeats(tiers.length)),
    );
    const bids: { seat: number; budget: number; action: GroupAction }[] = [];
    for (let guard = 0; guard < 300 && !s.done; guard++) {
      const actions: Record<number, GroupAction> = {};
      for (const seat of groupOwing(s)) {
        actions[seat] = groupBrainBid(s, seat, tiers[seat]);
        bids.push({ seat, budget: s.seats[seat].budget, action: actions[seat] });
      }
      s = resolveGroupRound(s, actions);
    }
    assert.ok(s.done, `the group draft ${seed} didn't finish`);
    return { s, bids };
  });
}

/** What a roster's players cost in total. */
export const paidBy = (roster: (RosterEntry | null)[]) => roster.reduce((t, e) => t + (e?.paid ?? 0), 0);
