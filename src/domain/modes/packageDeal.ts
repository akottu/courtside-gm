/**
 * Package Deal: players come up for bid in pairs, and one bid buys both.
 * Each side drafts three pairs (six players); when the draft ends, the
 * weakest fit is cut automatically and the other five play.
 *
 * On the shared engine a pair is one stand-in Player (both names, the
 * average rating for the CPU to value it, both players' positions) in a
 * three-slot "package" roster. `expandPackageRoster` turns the three pairs
 * back into the best five-man lineup.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, type DraftState } from "@/domain/draft/draft";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { familyPairs, isFamilyPool } from "@/domain/players/families";
import { getPool } from "@/domain/players/pools";
import { random } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import type { Player, Roster, RosterEntry } from "@/domain/types";

/** Pairs in the pool: three a side. */
export const PACKAGE_PAIRS = 6;
/** Stand-in ids for pairs, far above any real player id. */
const PAIR_ID_BASE = 900_000;

export interface PlayerPair {
  id: number;
  players: [Player, Player];
}

export const isPairId = (id: number) => id >= PAIR_ID_BASE;

/** The pair a stand-in player is for. */
export function pairOf(state: Pick<DraftState, "packages">, playerId: number): [Player, Player] | null {
  return state.packages?.[playerId] ?? null;
}

/** One Player standing in for a pair on the draft board. */
function standIn(id: number, [a, b]: [Player, Player]): Player {
  return {
    id,
    name: `${a.name} + ${b.name}`,
    number: a.number,
    positions: Array.from(new Set([...a.positions, ...b.positions])),
    era: a.era === b.era ? a.era : `${a.era} / ${b.era}`,
    teams: [a.teams[0] ?? "", ...(b.teams[0] ? [b.teams[0]] : [])].filter(Boolean),
    rating: Math.round((a.rating + b.rating) / 2),
    accolades: [],
    categories: a.categories,
  };
}

/** Shuffles a pool (seeded) and pairs it up at random: stars with stars, or with role players. A
 *  family pool pairs relatives only, no one twice. */
export function drawPairs(poolId: string): PlayerPair[] {
  if (isFamilyPool(poolId)) return drawFamilyPairs(poolId);
  const all = [...getPool(poolId)];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random(`package-shuffle:${poolId}:${i}`) * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const count = Math.min(PACKAGE_PAIRS, Math.floor(all.length / 2));
  return Array.from({ length: count }, (_, i) => ({
    id: PAIR_ID_BASE + i,
    players: [all[2 * i], all[2 * i + 1]] as [Player, Player],
  }));
}

function drawFamilyPairs(poolId: string): PlayerPair[] {
  const byId = new Map(getPool(poolId).map((p) => [p.id, p]));
  const pairs = familyPairs(poolId).filter(([a, b]) => byId.has(a) && byId.has(b));
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(random(`package-family:${poolId}:${i}`) * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  const used = new Set<number>();
  const out: PlayerPair[] = [];
  for (const [a, b] of pairs) {
    if (out.length >= PACKAGE_PAIRS) break;
    if (used.has(a) || used.has(b)) continue;
    used.add(a);
    used.add(b);
    out.push({ id: PAIR_ID_BASE + out.length, players: [byId.get(a)!, byId.get(b)!] });
  }
  return out;
}

/** A new Package Deal draft against the CPU. The pool needs PACKAGE_PAIRS × 2 players. */
export function createPackageDraft(poolId: string, difficulty: CpuDifficulty): DraftState {
  const pairs = drawPairs(poolId);
  if (pairs.length < PACKAGE_PAIRS) {
    throw new Error(`${poolId} has too few players for Package Deal (${PACKAGE_PAIRS * 2} needed).`);
  }
  const draft = createModeDraft({
    category: poolId,
    pool: pairs.map((p) => standIn(p.id, p.players)),
    difficulty,
    rules: "package",
  });
  return { ...draft, packages: Object.fromEntries(pairs.map((p) => [p.id, p.players])) };
}

/**
 * A side's three pairs as its best five: every way of cutting one of the six,
 * each placed in its best positions, keeping the strongest team (chemistry
 * counted). Each pair's price is split across its two players.
 */
export function expandPackageRoster(
  state: Pick<DraftState, "packages" | "category">,
  roster: Roster,
): { roster: Roster; cut: RosterEntry | null } {
  const six: RosterEntry[] = [];
  for (const entry of roster) {
    if (!entry) continue;
    const pair = pairOf(state, entry.player.id);
    if (!pair) {
      six.push(entry);
      continue;
    }
    const first = Math.ceil(entry.paid / 2);
    six.push({ ...entry, player: pair[0], paid: first });
    six.push({ ...entry, player: pair[1], paid: entry.paid - first });
  }
  if (six.length <= 5) return { roster: lineup(six), cut: null };

  let best: { roster: Roster; cut: RosterEntry; score: number } | null = null;
  for (let drop = 0; drop < six.length; drop++) {
    const five = lineup(six.filter((_, i) => i !== drop));
    const score = teamStrength(five) + chemistryBoost(five, state.category);
    if (!best || score > best.score) best = { roster: five, cut: six[drop], score };
  }
  return { roster: best!.roster, cut: best!.cut };
}

/**
 * Up to five players in their best positions on a five-slot roster: every
 * way of seating them, keeping the least total position penalty. Works on a
 * partial roster too (two players don't have to sit at PG and SG).
 * (Perfect Team seats its picks the same way.)
 */
export function lineup(entries: RosterEntry[]): Roster {
  const players = entries.slice(0, 5);
  let best: number[] = [];
  let bestPenalty = Infinity;
  const used = new Set<number>();
  const seat: number[] = [];
  const search = (i: number, total: number) => {
    if (total >= bestPenalty) return;
    if (i === players.length) {
      bestPenalty = total;
      best = [...seat];
      return;
    }
    for (let slot = 0; slot < 5; slot++) {
      if (used.has(slot)) continue;
      used.add(slot);
      seat.push(slot);
      search(i + 1, total + penaltyForSlot(players[i].player.positions, slot));
      seat.pop();
      used.delete(slot);
    }
  };
  search(0, 0);
  const roster: Roster = Array(5).fill(null);
  best.forEach((slot, i) => {
    roster[slot] = players[i];
  });
  return roster;
}
