/**
 * Starting-state builders for head-to-head matches, group drafts and the
 * Gauntlet. Every builder takes its own seed or ids, so each test owns its
 * data. Nothing here asserts: drivers only play moves.
 */
import playersData from "@/content/players.json";
import { cpuActionFor, flipPerspective, pickSlotFromOptions, rulesOf, type BidAction } from "@/domain/draft/draft";
import type { DraftState } from "@/domain/draft/draft";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { afterBidPatch, autoPlacePatch, joinPatch, sealedPool } from "@/domain/pvp/pvpEngine";
import type { MatchFormat, MatchRow, SealedBid } from "@/domain/pvp/pvp";
import {
  createGroupDraft,
  groupCurrentPlayer,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  resolveGroupRound,
  startGroupRounds,
  type GroupLine,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import {
  applyGauntletMove,
  gauntletRoundDraft,
  scoreGauntletRound,
  tierOf,
  withRound,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { allPoolIds, getPool, getPoolEntries } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, type CategoryId, type Player } from "@/domain/types";

export const PLAYERS = playersData as Player[];

// ── Head-to-head (1v1) ────────────────────────────────────────────

export const HOST = "host-1";
export const GUEST = "guest-2";
/** A fixed moment, so clock rules never read the machine's time. */
export const NOW = Date.parse("2026-11-15T12:00:00Z");
export const HOUR_MS = 3600_000;

/** A match row waiting for its guest, created at NOW. */
export function newMatch(seed: string, category = "hall-of-fame", format: MatchFormat = "rounds"): MatchRow {
  return {
    id: `m-${seed}`,
    code: "ABCDEF",
    category: category as CategoryId,
    format,
    visibility: "private",
    round_deadline: null,
    seed,
    host_id: HOST,
    guest_id: null,
    host_name: "Anish",
    guest_name: null,
    status: "waiting",
    state: null,
    turn: 0,
    host_bid_in: false,
    guest_bid_in: false,
    host_ready: false,
    guest_ready: false,
    host_misses: 0,
    guest_misses: 0,
    host_cpu: false,
    guest_cpu: false,
    series: null,
    winner_id: null,
    host_rating_change: null,
    guest_rating_change: null,
    version: 0,
    last_move_at: new Date(NOW).toISOString(),
    created_at: new Date(NOW).toISOString(),
  };
}

/** Writes a patch the way the route does (version bumped). */
export const apply = (m: MatchRow, patch: object): MatchRow => ({ ...m, ...patch, version: m.version + 1 });

/** A match the guest ("Sam") has joined: active, first player up. */
export function activeMatch(seed: string, category = "hall-of-fame", format: MatchFormat = "rounds"): MatchRow {
  const m = newMatch(seed, category, format);
  return apply(m, joinPatch(m, GUEST, "Sam"));
}

/** A bidding policy: what a side bids given its budget, the player's rating and the turn. */
export type Policy = (budget: number, rating: number, turn: number) => BidAction;
export const aggressive: Policy = (b, r, t) => ({
  passed: false,
  amount: Math.min(b, Math.max(0, Math.floor(r / 12) - (t % 3))),
});
export const thrifty: Policy = (b, r, t) =>
  t % 4 === 0 && b > 0 ? { passed: true } : { passed: false, amount: Math.min(b, Math.floor(r / 25)) };
export const allIn: Policy = (b) => ({ passed: false, amount: b });

/**
 * Plays a joined round-by-round match to the end, both bids each turn, a
 * broke side's bid left to the engine (null), placements by the clock.
 */
export function playMatch(m0: MatchRow, hostP: Policy, guestP: Policy): MatchRow {
  let m = m0;
  for (let guard = 0; guard < 200 && m.status === "active"; guard++) {
    const s = m.state!;
    if (s.phase === "placing") {
      m = apply(m, autoPlacePatch(m));
      continue;
    }
    const rating = s.currentPlayer!.rating;
    const host = s.userBudget > 0 ? hostP(s.userBudget, rating, m.turn) : null;
    const guest = s.cpuBudget > 0 ? guestP(s.cpuBudget, rating, m.turn) : null;
    m = apply(m, afterBidPatch(m, host, guest));
  }
  return m;
}

/** A sealed match the guest has joined. */
export const sealedMatch = (seed: string, category = "hall-of-fame") => activeMatch(seed, category, "sealed");

/** A full sealed list for one side: `f` gives a dollar amount or "pass" for each pool player in order. */
export const listOf = (m: MatchRow, f: (rating: number, i: number) => number | "pass"): SealedBid[] =>
  sealedPool(m.state!).map((p, i) => {
    const v = f(p.rating, i);
    return v === "pass" ? { player_id: p.id, passed: true, amount: 0 } : { player_id: p.id, passed: false, amount: v };
  });

/** Total paid by a roster plus what's left: must equal what the side started with. */
export const spentPlusLeft = (roster: DraftState["userRoster"], left: number) =>
  roster.reduce((t, e) => t + (e?.paid ?? 0), 0) + left;

// ── Group drafts ──────────────────────────────────────────────────

/** Players per primary position (the first listed). */
export const byPrimaryPosition = (pool: Player[]): Record<string, number> => {
  const n: Record<string, number> = {};
  for (const p of pool) n[p.positions[0]] = (n[p.positions[0]] ?? 0) + 1;
  return n;
};

/**
 * The first pool whose players fit `fits`, found in the pool data so a test
 * doesn't pin one pool's contents (they're rebuilt from sources). Only pools
 * with one entry per player count: getPool picks one of a player's versions at
 * random, so another pool's positions can change from call to call. Throws if
 * none fits, so a lost fixture fails loudly.
 */
export function poolWhere(what: string, fits: (players: Player[]) => boolean): string {
  const id = allPoolIds().find((pool) => {
    const entries = getPoolEntries(pool);
    return new Set(entries.map((e) => e.playerId)).size === entries.length && fits(getPool(pool));
  });
  if (!id) throw new Error(`fixture: no pool ${what}`);
  return id;
}

/** The smallest pool and the fewest GMs it can't seat (five players each). */
export function poolTooSmall(): { pool: string; seats: number } {
  const [pool] = [...allPoolIds()].sort((a, b) => getPool(a).length - getPool(b).length);
  return { pool, seats: Math.floor(getPool(pool).length / ROSTER_SIZE) + 1 };
}

export const members = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` }));

/** A bidding style per seat: a dollar amount or "pass" for each pool player. */
export type GroupStyle = (seat: number) => (rating: number, i: number) => number | "pass";

export const groupListFor = (
  state: GroupState,
  seat: number,
  f: (rating: number, i: number) => number | "pass",
): GroupLine[] =>
  state.pool.map((p, i) => {
    const v = f(p.rating, i);
    return v === "pass" ? { player_id: p.id, passed: true, amount: 0 } : { player_id: p.id, passed: false, amount: v };
  });

export const GROUP_STYLES: Record<"mixed" | "nines" | "allOnes" | "allPass", GroupStyle> = {
  mixed: (seat) => (r, i) => ((i + seat) % 5 === 0 ? "pass" : Math.max(0, Math.floor(r / 12) - ((i + seat) % 4))),
  nines: (seat) => (r, i) => (seat % 2 ? Math.floor(r / 20) : i < 3 ? 9 : "pass"),
  allOnes: () => () => 1, // everyone bids $1 on everything: ties everywhere
  allPass: () => () => "pass", // everyone passes everything
};

/** A fresh group draft for `n` GMs, made under `seed`. */
export const newGroup = (seed: string, category: string, n: number) =>
  withSeed(seed, () => createGroupDraft(category as CategoryId, PLAYERS, members(n)));

/**
 * Plays the same lists one player at a time, the way the server does for a
 * round-by-round group: each round, only GMs who owe a bid send one, and
 * winners slot their players (last option offered) before bidding again.
 * `skip(seat, round)` is a GM whose clock ran out. Call inside withSeed.
 */
export function playGroupRounds(
  start: GroupState,
  lists: GroupLine[][],
  skip: (seat: number, round: number) => boolean = () => false,
): GroupState {
  let s = startGroupRounds(start);
  for (let guard = 0; guard < 500 && !s.done; guard++) {
    for (let seat = 0; seat < s.seats.length; seat++) {
      while (groupToPlace(s, seat) && !skip(seat, s.history.length)) {
        const options = groupPlacementOptions(s, seat);
        s = placeGroupPick(s, seat, options[options.length - 1]);
      }
    }
    const player = groupCurrentPlayer(s)!;
    const actions: Record<number, { passed: boolean; amount: number } | undefined> = {};
    for (const seat of groupOwing(s)) {
      if (skip(seat, s.history.length)) continue;
      const line = lists[seat].find((l) => l.player_id === player.id)!;
      actions[seat] =
        line.passed || line.amount > s.seats[seat].budget
          ? { passed: true, amount: 0 }
          : { passed: false, amount: line.amount };
    }
    s = resolveGroupRound(s, actions);
  }
  return s;
}

// ── Gauntlet ──────────────────────────────────────────────────────

/** A GM's decision at a draft state, made the way a CPU of `skill` would from the user's side. */
export function gauntletDecision(s: DraftState, skill: CpuDifficulty): GauntletMove {
  if (s.phase === "placing")
    return { slot: pickSlotFromOptions(s.pendingEntry!.player.positions, s.placementOptions!, rulesOf(s)) };
  const a = cpuActionFor(flipPerspective(s), skill);
  return a.passed ? { pass: true } : { bid: Math.min(s.userBudget, Math.max(0, Math.round(a.amount))) };
}

/**
 * Plays one legacy Gauntlet round the way the server does: every move is its
 * own request, with the round seed set fresh each time.
 */
export function playGauntletRound(seed: string, round: number, category: string, skill: CpuDifficulty) {
  const spec = { category, difficulty: tierOf(round).difficulty };
  let draft = withSeed(seed, () => gauntletRoundDraft(spec));
  const opening = draft;
  for (let i = 0; i < 300 && draft.phase !== "done"; i++) {
    const m = withSeed(`${seed}:decide:${i}`, () => gauntletDecision(draft, skill));
    const frames = withSeed(seed, () => applyGauntletMove(draft, m));
    draft = frames[frames.length - 1];
  }
  const { series, log } = withSeed(seed, () => scoreGauntletRound(draft, round));
  return { opening, draft, series, log };
}

/** A legacy Gauntlet entry that has played these rounds (each a 4-1 win unless overridden). */
export function gauntletEntry(
  id: string,
  logs: Partial<GauntletRoundLog>[],
  status?: GauntletEntry["status"],
): GauntletEntry {
  let e: GauntletEntry = { userId: id, name: id, cpu: false, status: "playing", inRound: null, log: [] };
  logs.forEach((l, i) => {
    e = withRound(e, { round: i + 1, won: true, userWins: 4, cpuWins: 1, gap: 0, ...l });
  });
  return status ? { ...e, status } : e;
}

/** An elimination Gauntlet of `n` GMs (u0…), round 1 open. */
export function eliminationField(n: number): GauntletState {
  return {
    rounds: [{ category: "modern-day", difficulty: "rookie" }],
    players: Array.from({ length: n }, (_, i) => ({
      userId: `u${i}`,
      name: `GM ${i}`,
      cpu: false,
      status: "playing" as const,
      inRound: null,
      log: [],
    })),
    deadline: null,
    elimination: { round: 1, roundHours: 24, randomPools: false, field: n, results: [] },
  };
}

/** Records this round's [team score, money left] for the listed GMs. */
export function eliminationScores(g: GauntletState, scores: Record<string, [number, number]>): GauntletState {
  const round = g.elimination!.round;
  return {
    ...g,
    players: g.players.map((p) =>
      scores[p.userId]
        ? {
            ...p,
            log: [
              ...p.log,
              {
                round,
                won: true,
                userWins: 0,
                cpuWins: 0,
                gap: 0,
                score: scores[p.userId][0],
                moneyLeft: scores[p.userId][1],
              },
            ],
          }
        : p,
    ),
  };
}

/** Options for resolveEliminationRound at a fixed time. */
export const eliminationOpts = (deadlinePassed = false) => ({ now: NOW, deadlinePassed, pickPool: () => "all-stars" });
