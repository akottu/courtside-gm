import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "./types";
import type { GroupLine, GroupState } from "./groupDraft";
import { wouldCreateChemistry } from "./chemistry";
import { penaltyForSlot } from "./positionPenalty";
import { random } from "./rng";

export type CpuDifficulty = "easy" | "medium" | "hard";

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
  /** CPU difficulty — affects bidding aggressiveness and awareness. */
  difficulty?: CpuDifficulty;
}

export interface CpuDecision {
  passed: boolean;
  amount: number;
}

const VALUE_MULTIPLIER = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;

export function getCpuBid({ player, budget, slotsRemaining, opponentSlotsRemaining, opponentBudget, poolAvgRating, cpuRoster, category, difficulty = "medium" }: CpuBidParams): CpuDecision {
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
  // Higher chance on elite players — the CPU has favorites too.
  let isOverpay = false;
  if (player.rating >= 93 && r() < 0.15) {
    // Superstar splurge — CPU goes all-in
    bid *= 1.4 + r() * 0.4;
    isOverpay = true;
  } else if (r() < 0.08 && player.rating >= 85) {
    bid *= 1.2 + r() * 0.3;
    isOverpay = true;
  } else if (r() < 0.12 && player.rating < 82) {
    bid *= 0.5 + r() * 0.25;
  }

  // --- Early-draft pacing ---
  // Slight restraint on pick 1, but if a superstar shows up, go for it.
  if (picksMade === 0 && player.rating < 93) {
    bid *= 0.75 + r() * 0.15;
  }

  // --- Budget management ---
  // Going broke isn't catastrophic — both sides always end up with 5 players
  // via free auto-assignment. The CPU should be willing to spend big on stars
  // and take its chances with free pickups at the end, just like a human would.
  if (perSlot < 2 && player.rating < 85) {
    // Only tighten up on mediocre players when budget is low
    bid *= 0.7 + (perSlot / 2) * 0.3;
  }

  // Soft cap: higher ceiling for elite players, they're worth going all-in for
  if (!isOverpay) {
    if (player.rating >= 93) {
      bid = Math.min(bid, perSlot * 4.5); // willing to spend big on superstars
    } else if (player.rating >= 88) {
      bid = Math.min(bid, perSlot * 3.5);
    } else {
      bid = Math.min(bid, perSlot * 2.5);
    }
  }

  // Hard cap: allow up to 65% of budget on one player (was 40%)
  // On elite players, allow up to 80% — go for it
  if (slotsRemaining > 1) {
    const hardCapPct = player.rating >= 93 ? 0.8 : player.rating >= 88 ? 0.65 : 0.5;
    bid = Math.min(bid, budget * hardCapPct);
  }

  // No reserve requirement — CPU is willing to go broke and take free pickups
  // Just can't spend more than it has
  bid = Math.min(bid, budget);

  // Apply minimum bid floor — this is the key anti-exploit measure
  bid = Math.max(bid, Math.min(minBid, budget));

  // --- Difficulty modifiers ---
  if (difficulty === "easy") {
    // Easy: underbids by 20-40%, makes occasional mistakes
    bid *= 0.6 + r() * 0.2;
    // Occasionally passes on decent players that medium wouldn't
    if (player.rating >= 80 && player.rating < 90 && r() < 0.15) {
      return { passed: true, amount: 0 };
    }
  } else if (difficulty === "hard") {
    // Hard: ruthlessly optimal. Designed to feel unfair.
    //   1. Aggressive passing to poison opponent's roster with bad players
    //   2. Efficient bidding — reads the pool and opponent's budget
    //   3. Budget hoarding to dominate late rounds
    //   4. Higher minimum bids on stars — never lets value slip
    //   5. Counter-bidding: bids just enough to beat likely human amounts

    const avg = poolAvgRating ?? 82;

    // STRATEGIC PASSING: pass on below-average players aggressively.
    // The goal is to force the opponent to either take bad players or
    // spend money winning them — both outcomes favor the hard CPU.
    if (player.rating < avg - 3 && slotsRemaining > 1) {
      // Below average — always pass to dump on opponent
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg && slotsRemaining > 2 && r() < 0.8) {
      // Average or below with picks left — usually pass
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg + 2 && slotsRemaining > 3 && r() < 0.5) {
      // Slightly above average early — pass to wait for better
      return { passed: true, amount: 0 };
    }

    // COUNTER-BIDDING: estimate what a human would bid and go just above.
    // Humans typically bid 20-40% of their budget on stars, $0-2 on role players.
    const humanLikelyBid = player.rating >= 93 ? Math.ceil(perSlot * 1.5)
      : player.rating >= 88 ? Math.ceil(perSlot * 0.9)
      : Math.ceil(perSlot * 0.5);
    bid = Math.max(bid, humanLikelyBid + 1);

    // EFFICIENT BIDDING: relative to pool quality
    const aboveAvg = player.rating - avg;
    if (aboveAvg > 8) {
      // Elite outlier — bid aggressively, these players win games
      bid *= 1.35;
    } else if (aboveAvg > 4) {
      // Strong player — bid confidently
      bid *= 1.15;
    } else if (aboveAvg > 0) {
      // Average — conserve budget
      bid *= 0.8;
    } else {
      // Below average but still bidding — minimum effort
      bid *= 0.5;
    }

    // BUDGET HOARDING: hard CPU values having money for the last 2 picks.
    if (aboveAvg <= 4 && slotsRemaining > 2) {
      bid = Math.min(bid, perSlot * 1.3);
    }

    // POSITION PRIORITY: hard CPU bids more for players that fill
    // its remaining positions with zero penalty.
    if (cpuRoster) {
      const openSlotIndexes: number[] = [];
      for (let i = 0; i < cpuRoster.length; i++) {
        if (!cpuRoster[i]) openSlotIndexes.push(i);
      }
      let bestPenalty = Infinity;
      for (const idx of openSlotIndexes) {
        const pen = penaltyForSlot(player.positions, idx);
        if (pen < bestPenalty) bestPenalty = pen;
      }
      if (bestPenalty === 0) {
        bid *= 1.15; // Perfect fit bonus
      } else if (bestPenalty >= 5) {
        bid *= 0.5; // Terrible fit — heavy discount
      }
    }

    // HIGHER MINIMUM FLOORS — hard CPU never lets stars go cheap
    const hardMinBid = player.rating >= 95 ? 6
      : player.rating >= 93 ? 5
      : player.rating >= 90 ? 4
      : player.rating >= 87 ? 3
      : player.rating >= 83 ? 2
      : 0;
    bid = Math.max(bid, Math.min(hardMinBid, budget));

    // Never passes on last slot
    if (slotsRemaining === 1) {
      bid = Math.max(bid, 0);
    }
  }
  // Medium uses the base strategy as-is

  bid = Math.max(0, Math.min(bid, budget));
  return { passed: false, amount: Math.round(bid) };
}

/**
 * Generates a full sealed bid list for a CPU seat.
 *
 * Key insight for sealed drafts: you SHOULD bid on many more players
 * than you need, because most bids will fail (someone else outbids you).
 * The game drops bids you can't afford when the player comes up.
 * So total bids >> $25 is correct strategy.
 *
 * Each CPU gets unique random values via a per-seat stream prefix.
 */
export function generateCpuSealedList(state: GroupState, seatIndex: number, difficulty: CpuDifficulty = "medium"): GroupLine[] {
  const pool = state.pool;
  const avgRating = pool.reduce((sum, p) => sum + p.rating, 0) / pool.length;
  const numGMs = state.seats.length;
  // Per-CPU random stream so each CPU gets different values
  const r = (tag: string) => random(`sealed:${seatIndex}:${tag}`);

  const VALUE_MUL = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;

  return pool.map((player) => {
    // Base value from rating
    const trueValue = (player.rating / 100) * VALUE_MUL;
    const variance = 1 + (r(`v:${player.id}`) * 0.8 - 0.3); // 0.7x to 1.5x
    let bid = trueValue * variance;

    // Pool-quality awareness: bid more on players above average
    const aboveAvg = (player.rating - avgRating) / 10;
    bid *= 1 + aboveAvg * 0.2;

    // Competition multiplier: more GMs = need to bid higher to win
    // In a 8-GM draft you need to outbid 7 others; in 3-GM only 2
    const competitionFactor = 1 + (numGMs - 2) * 0.08;
    bid *= competitionFactor;

    // Pass on genuinely bad players (below avg by a lot)
    if (player.rating < avgRating - 8 && r(`pass:${player.id}`) < 0.6) {
      return { player_id: player.id, passed: true, amount: 0 };
    }
    if (player.rating < avgRating - 4 && r(`pass2:${player.id}`) < 0.25) {
      return { player_id: player.id, passed: true, amount: 0 };
    }

    // Difficulty adjustments
    if (difficulty === "easy") {
      bid *= 0.5 + r(`diff:${player.id}`) * 0.3; // underbids significantly
      // Easy CPUs pass on more players
      if (player.rating < avgRating && r(`epass:${player.id}`) < 0.3) {
        return { player_id: player.id, passed: true, amount: 0 };
      }
    } else if (difficulty === "hard") {
      // Hard CPUs bid smarter: higher on stars, lower on role players
      if (aboveAvg > 0.5) bid *= 1.3;
      else bid *= 0.8;
    }

    // Personality variance: occasional splurge or lowball
    if (player.rating >= 92 && r(`splurge:${player.id}`) < 0.2) {
      bid *= 1.4 + r(`splurge2:${player.id}`) * 0.5; // superstar splurge
    } else if (player.rating < 80 && r(`low:${player.id}`) < 0.15) {
      bid *= 0.4; // meh, lowball
    }

    // Floor: never bid $0 on a player you want — bid at least $1 on anyone 80+
    if (player.rating >= 80) bid = Math.max(bid, 1);

    // Cap: don't bid more than the full budget on any one player
    bid = Math.min(Math.max(0, Math.round(bid)), STARTING_BUDGET);

    return { player_id: player.id, passed: false, amount: bid };
  });
}
