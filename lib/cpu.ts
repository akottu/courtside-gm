import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "./types";
import { wouldCreateChemistry } from "./chemistry";
import { penaltyForSlot } from "./positionPenalty";
import { random } from "./rng";

interface CpuBidParams {
  player: Player;
  budget: number;
  slotsRemaining: number;
  /** Opponent's remaining slots — lets the CPU gauge competition level. */
  opponentSlotsRemaining?: number;
  /** Opponent's remaining budget — lets the CPU gauge competition level. */
  opponentBudget?: number;
  /** Average rating of remaining players in the pool (if known). */
  poolAvgRating?: number;
  /** CPU's current roster — lets it check for team chemistry. */
  cpuRoster?: Roster;
  /** Pool category — enables country chemistry in international pool. */
  category?: string;
}

export interface CpuDecision {
  passed: boolean;
  amount: number;
}

const VALUE_MULTIPLIER = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;

export function getCpuBid({ player, budget, slotsRemaining, opponentSlotsRemaining, opponentBudget, poolAvgRating, cpuRoster, category }: CpuBidParams): CpuDecision {
  if (slotsRemaining <= 0) return { passed: true, amount: 0 };
  if (budget <= 0) return { passed: false, amount: 0 };

  const r = () => random(`cpu:${player.id}`);

  const picksMade = ROSTER_SIZE - slotsRemaining;
  const perSlot = budget / slotsRemaining;

  // --- Minimum bid floors ---
  // The CPU should NEVER let a good player go for free. These floors
  // prevent the "$0 on everything" exploit.
  const minBid = player.rating >= 92 ? 3
    : player.rating >= 87 ? 2
    : player.rating >= 80 ? 1
    : 0;

  // --- Strategic pass ---
  // Only pass on genuinely bad players, and rarely.
  // Never pass on anyone rated 80+.
  let passChance = 0;
  if (player.rating < 72) {
    passChance = 0.35 + r() * 0.1;
  } else if (player.rating < 78) {
    passChance = 0.12 + r() * 0.08;
    if (perSlot < 1) passChance += 0.1; // tight budget, more likely to pass on mediocre
  }
  // Never pass if we have a minimum bid floor for this player
  if (minBid > 0) passChance = 0;
  // Never pass on the last slot — take whoever you can get
  if (slotsRemaining === 1) passChance = 0;
  if (r() < passChance) return { passed: true, amount: 0 };

  // --- Base bid from player value ---
  const trueValue = (player.rating / 100) * VALUE_MULTIPLIER;
  const variance = 1 + (r() * 0.7 - 0.25); // 0.75x - 1.45x
  let bid = trueValue * variance;

  // --- Pool awareness ---
  // If this player is above the pool average, bid more aggressively.
  // If below, bid conservatively.
  if (poolAvgRating) {
    const aboveAvg = (player.rating - poolAvgRating) / 10; // e.g., +1.0 for 10 pts above avg
    bid *= 1 + aboveAvg * 0.15; // ±15% per 10 rating points above/below average
  }

  // --- Chemistry awareness ---
  // If this player shares a team jersey with someone already on the roster,
  // the CPU values them higher — the synergy boost is worth overpaying for.
  if (cpuRoster) {
    const { hasTeammate, teammateCount } = wouldCreateChemistry(player, cpuRoster, category);
    if (hasTeammate) {
      // +15% for forming a pair, +25% for forming a trio
      bid *= teammateCount >= 2 ? 1.25 : 1.15;
    }
  }

  // --- Position awareness ---
  // Check how well this player fits the remaining open slots on the roster.
  // If the best open slot still carries a penalty, reduce the bid.
  // If the player perfectly fits a needed position, slightly boost.
  if (cpuRoster) {
    const openSlotIndexes: number[] = [];
    for (let i = 0; i < cpuRoster.length; i++) {
      if (!cpuRoster[i]) openSlotIndexes.push(i);
    }
    if (openSlotIndexes.length > 0) {
      // Find the best (lowest penalty) open slot for this player
      let bestPenalty = Infinity;
      for (const idx of openSlotIndexes) {
        const pen = penaltyForSlot(player.positions, idx);
        if (pen < bestPenalty) bestPenalty = pen;
      }
      if (bestPenalty === 0) {
        // Perfect fit — slight boost for filling a needed position
        bid *= 1.08;
      } else if (bestPenalty <= 2) {
        // Adjacent position, minor discount
        bid *= 0.92;
      } else if (bestPenalty <= 5) {
        // Poor fit — significant discount
        bid *= 0.7;
      } else {
        // Terrible fit — heavily discount, this player will lose
        // a lot of effective rating from the penalty
        bid *= 0.45;
      }
    }
  }

  // --- Opponent awareness + Budget dominance ---
  const oppSlots = opponentSlotsRemaining ?? slotsRemaining;
  const oppBudget = opponentBudget ?? budget;
  const cpuPerSlot = slotsRemaining > 0 ? budget / slotsRemaining : 0;
  const oppPerSlot = oppSlots > 0 ? oppBudget / oppSlots : 0;

  if (oppSlots <= 0) {
    // Opponent full: still bid to "buy" good players, just less
    bid *= 0.5;
  } else if (oppBudget <= 0) {
    // Opponent broke: bid just enough to secure the player
    // $1 wins but vary it so it's not robotic
    bid = Math.max(1, Math.round(1 + r() * 2));
  } else if (cpuPerSlot > oppPerSlot * 1.8) {
    // --- BUDGET BULLY ---
    // CPU has dominant budget advantage (e.g. $10 vs $4 with 2 slots each).
    // Strategy: bid just above what the opponent can afford per slot.
    // This guarantees winning this player AND having enough to outbid
    // on remaining players too.
    const bullyBid = Math.ceil(oppPerSlot) + 1 + Math.round(r() * 2);
    // Take the higher of normal bid and bully bid — don't underbid on
    // elite players just because the bully threshold is low
    bid = Math.max(bid, bullyBid);
    // But don't exceed what we'd need to still dominate the rest
    const reservePerRemainingSlot = Math.ceil(oppPerSlot) + 1;
    const maxBully = budget - (slotsRemaining - 1) * reservePerRemainingSlot;
    if (maxBully > bullyBid && player.rating >= 85) {
      // Can afford to splurge on a good player and still dominate
      bid = Math.max(bid, Math.min(bid * 1.15, maxBully));
    }
  } else if (oppPerSlot > cpuPerSlot * 1.8) {
    // --- BUDGET UNDERDOG ---
    // Opponent has the budget advantage. Be scrappy: bid lower on
    // contested players (save money), bid aggressively on players
    // the opponent might pass on (lower rated, bad position fit).
    if (player.rating >= 88) {
      bid *= 0.75; // Don't get into bidding wars you'll lose
    } else {
      bid *= 1.1; // Pick up the value players the opponent might skip
    }
  } else {
    // Even budgets: slight discount if opponent has fewer needs
    const contestRatio = Math.min(oppSlots, slotsRemaining) / slotsRemaining;
    bid *= 0.7 + contestRatio * 0.3;
  }

  // --- Game stage awareness ---
  if (picksMade <= 1) {
    // EARLY GAME: conservative, don't blow budget on pick 1-2
    // (existing early-draft pacing below handles this too)
  } else if (picksMade >= 3) {
    // LATE GAME: more aggressive, especially on good players.
    // Remaining picks are precious — don't let value slip away.
    if (player.rating >= 85) {
      bid *= 1.1 + (picksMade - 3) * 0.05; // escalates for final picks
    }
  }

  // --- Emotional variance ---
  // Occasionally overpays (exciting player) or lowballs (cold feet).
  let isOverpay = false;
  if (r() < 0.06 && player.rating >= 85) {
    bid *= 1.2 + r() * 0.3;
    isOverpay = true;
  } else if (r() < 0.12 && player.rating < 82) {
    bid *= 0.5 + r() * 0.25;
  }

  // --- Early-draft pacing ---
  // Hold back slightly on the first pick so the CPU doesn't blow its
  // whole budget on pick 1, but not so much that it loses every opener.
  if (picksMade === 0) {
    bid *= 0.7 + r() * 0.15;
  }

  // --- Budget management ---
  if (perSlot < 2) {
    bid *= 0.7 + (perSlot / 2) * 0.3;
  }

  // Soft cap: don't spend more than 2.5x per-slot average (except overpay)
  if (!isOverpay) {
    bid = Math.min(bid, perSlot * 2.5);
  }

  // Hard cap: never more than 40% of remaining budget unless last slot
  if (slotsRemaining > 1) {
    bid = Math.min(bid, budget * 0.4);
  }

  // Keep $1 reserve per remaining slot
  const maxAffordable = budget - (slotsRemaining - 1);
  bid = Math.min(bid, maxAffordable);

  // Apply minimum bid floor — this is the key anti-exploit measure
  bid = Math.max(bid, Math.min(minBid, budget));

  bid = Math.max(0, Math.min(bid, budget));
  return { passed: false, amount: Math.round(bid) };
}
