import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "@/domain/types";
import type { GroupLine, GroupState } from "@/domain/pvp/groupDraft";
import { wouldCreateChemistry } from "@/domain/draft/chemistry";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { random } from "@/domain/rng";

/**
 * 7 CPU difficulty tiers, from clueless to unfair.
 *
 * | Tier       | Gauntlet Rounds | Behavior                                           |
 * |------------|----------------|----------------------------------------------------|
 * | rookie     | 1-5            | Overbids low players, passes on stars, no awareness |
 * | pro        | 6-10           | Slight underbidding, basic awareness, loose play    |
 * | starter    | 11-15          | Standard baseline — current medium                  |
 * | all-star   | 16-20          | Sharper pool awareness, starts counter-bidding      |
 * | superstar  | 21-25          | Current hard — strategic passing, budget bullying    |
 * | hall-of-fame| 26-30         | Even harder — tighter counters, chemistry hunting    |
 * | legend     | 31-35+         | Near-perfect play — reads your budget, wastes nothing|
 */
export type CpuDifficulty =
  | "rookie"
  | "pro"
  | "starter"
  | "all-star"
  | "superstar"
  | "hall-of-fame"
  | "legend"
  // Legacy aliases — map to new tiers internally
  | "easy"
  | "medium"
  | "hard";

export const CPU_TIER_IDS = ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"] as const;
export type CpuTier = (typeof CPU_TIER_IDS)[number];

/**
 * A group CPU seat's tier, from its user_id ("cpu-<tier>-<uuid>"). Seats made
 * before the seven tiers say easy, medium or hard (Pro, Starter, All-NBA).
 */
export function cpuSeatTier(userId: string): CpuTier {
  const tier = [...CPU_TIER_IDS, "easy", "medium", "hard"].find((t) => userId.startsWith(`cpu-${t}-`));
  return normalizeDifficulty((tier as CpuDifficulty | undefined) ?? "starter");
}

/** A difficulty from a URL parameter, or the fallback when it's missing or unknown. */
export function parseDifficulty(value: string | null | undefined, fallback: CpuDifficulty): CpuDifficulty {
  return (CPU_TIER_IDS as readonly string[]).includes(value ?? "") ? (value as CpuDifficulty) : fallback;
}

/** Normalize legacy difficulty names to new tier names. */
export function normalizeDifficulty(d: CpuDifficulty): Exclude<CpuDifficulty, "easy" | "medium" | "hard"> {
  if (d === "easy") return "pro";
  if (d === "medium") return "starter";
  if (d === "hard") return "superstar";
  return d;
}

/** Numeric level 0-6 for comparison operators in bidding logic. */
function difficultyLevel(d: CpuDifficulty): number {
  const levels: Record<string, number> = {
    rookie: 0,
    pro: 1,
    starter: 2,
    "all-star": 3,
    superstar: 4,
    "hall-of-fame": 5,
    legend: 6,
    easy: 1,
    medium: 2,
    hard: 4,
  };
  return levels[d] ?? 2;
}

export const DIFFICULTY_LABELS: Record<string, string> = {
  rookie: "Rookie",
  pro: "Pro",
  starter: "Starter",
  "all-star": "All-Star",
  superstar: "All-NBA",
  "hall-of-fame": "Hall of Fame",
  legend: "Legend",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/**
 * The CPU levels' colours, one gradient from yellow (Rookie) to red (Legend),
 * used wherever a level is shown: the slider, the Gauntlet ladders, badges.
 */
export const CPU_TIER_COLORS: Record<CpuTier, string> = {
  rookie: "#fde047",
  pro: "#facc15",
  starter: "#fbbf24",
  "all-star": "#fb923c",
  superstar: "#f97316",
  "hall-of-fame": "#f4511e",
  legend: "#ef4444",
};

/** A level's colour by id (also the old easy/medium/hard), grey if unknown. */
export function cpuTierColor(id: string | null | undefined): string {
  const legacy: Record<string, CpuTier> = { easy: "rookie", medium: "starter", hard: "superstar" };
  const tier = (id && (id in CPU_TIER_COLORS ? id : legacy[id])) as CpuTier | undefined;
  return tier ? CPU_TIER_COLORS[tier] : "#a3a3a3";
}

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
  /**
   * Position penalty for this game's roster slots (Blacktop and Full GM have
   * their own). Defaults to the standard 5-slot penalty.
   */
  slotPenalty?: (positions: string[], slotIndex: number) => number;
}

export interface CpuDecision {
  passed: boolean;
  amount: number;
}

const VALUE_MULTIPLIER = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;

/** A mode's draft economy: what each side starts with, and how many slots it fills. */
export interface CpuEconomy {
  startingBudget: number;
  rosterSize: number;
}

/**
 * getCpuBid for any draft economy. The bidding AI (its values, floors and
 * tier behaviour) is tuned in standard terms — $25 for 5 slots — so a mode
 * with a different economy is translated into standard dollars and slots,
 * bid on, and the bid scaled back. Standard games pass straight through.
 */
/** Tiers that never pay more than it takes to beat the opponent's whole budget. */
const READS_BUDGET = new Set<CpuDifficulty>(["superstar", "hall-of-fame", "legend"]);

/**
 * The most a top-tier CPU will pay: one dollar over everything the opponent
 * has left wins outright, so anything above that is wasted. When the
 * opponent's roster is full they can't bid at all, so $0 wins.
 */
function capToOpponent(
  amount: number,
  difficulty: CpuDifficulty | undefined,
  opponentBudget?: number,
  opponentSlotsRemaining?: number,
): number {
  if (!difficulty || !READS_BUDGET.has(normalizeDifficulty(difficulty)) || opponentBudget === undefined) return amount;
  if (opponentSlotsRemaining !== undefined && opponentSlotsRemaining <= 0) return 0;
  return Math.min(amount, Math.max(0, Math.floor(opponentBudget)) + 1);
}

export function getCpuBidForEconomy(params: CpuBidParams, economy?: CpuEconomy): CpuDecision {
  if (!economy || (economy.startingBudget === STARTING_BUDGET && economy.rosterSize === ROSTER_SIZE)) {
    return getCpuBid(params);
  }
  const money = economy.startingBudget / STARTING_BUDGET;
  const toStdSlots = (slots: number) =>
    slots <= 1 ? slots : Math.max(2, Math.round((slots * ROSTER_SIZE) / economy.rosterSize));
  const decision = getCpuBid({
    ...params,
    budget: params.budget / money,
    opponentBudget: params.opponentBudget === undefined ? undefined : params.opponentBudget / money,
    slotsRemaining: toStdSlots(params.slotsRemaining),
    opponentSlotsRemaining:
      params.opponentSlotsRemaining === undefined ? undefined : toStdSlots(params.opponentSlotsRemaining),
  });
  if (decision.passed) return decision;
  const amount = Math.max(0, Math.min(params.budget, Math.round(decision.amount * money)));
  return {
    passed: false,
    amount: capToOpponent(amount, params.difficulty, params.opponentBudget, params.opponentSlotsRemaining),
  };
}

export function getCpuBid({
  player,
  budget,
  slotsRemaining,
  opponentSlotsRemaining,
  opponentBudget,
  poolAvgRating,
  cpuRoster,
  category,
  difficulty = "medium",
  slotPenalty = penaltyForSlot,
}: CpuBidParams): CpuDecision {
  if (slotsRemaining <= 0) return { passed: true, amount: 0 };
  if (budget <= 0) return { passed: false, amount: 0 };

  const r = () => random(`cpu:${player.id}`);

  const picksMade = ROSTER_SIZE - slotsRemaining;
  const perSlot = budget / slotsRemaining;

  // --- Minimum bid floors ---
  // The CPU should NEVER let a good player go for free. These floors
  // prevent the "$0 on everything" exploit.
  const minBid = player.rating >= 92 ? 3 : player.rating >= 87 ? 2 : player.rating >= 80 ? 1 : 0;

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
        const pen = slotPenalty(player.positions, idx);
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
    // All-NBA splurge — CPU goes all-in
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

  // --- Difficulty modifiers (7 tiers) ---
  const level = difficultyLevel(difficulty);
  const avg = poolAvgRating ?? 82;

  if (level <= 0) {
    // ── ROOKIE: genuinely bad at drafting ──────────────────────────
    // Overbids on low players, passes on stars, no position/chemistry awareness.
    bid *= 0.4 + r() * 0.5; // wildly inaccurate bids
    // Passes on good players by mistake
    if (player.rating >= 85 && r() < 0.2) {
      return { passed: true, amount: 0 };
    }
    // Overbids on bad players
    if (player.rating < 78) {
      bid *= 1.5 + r() * 1.0;
    }
  } else if (level <= 1) {
    // ── PRO: loose, underbids, basic awareness ─────────────────────
    bid *= 0.6 + r() * 0.25;
    if (player.rating >= 80 && player.rating < 90 && r() < 0.12) {
      return { passed: true, amount: 0 };
    }
  } else if (level <= 2) {
    // ── STARTER: standard baseline (current medium) ────────────────
    // Uses the base strategy as-is — no modifier needed.
  } else if (level <= 3) {
    // ── ALL-STAR: sharper pool awareness, starts counter-bidding ───
    const aboveAvg = player.rating - avg;
    if (aboveAvg > 5) bid *= 1.15;
    else if (aboveAvg < -3) bid *= 0.7;

    // Light counter-bidding
    const humanGuess =
      player.rating >= 90
        ? Math.ceil(perSlot * 1.2)
        : player.rating >= 85
          ? Math.ceil(perSlot * 0.7)
          : Math.ceil(perSlot * 0.35);
    bid = Math.max(bid, humanGuess);

    // Slightly higher min floors
    const asMinBid = player.rating >= 92 ? 4 : player.rating >= 87 ? 3 : player.rating >= 82 ? 1 : 0;
    bid = Math.max(bid, Math.min(asMinBid, budget));
  } else if (level <= 4) {
    // ── ALL-NBA: strategic passing, budget bullying (old "hard") ─
    if (player.rating < avg - 3 && slotsRemaining > 1) {
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg && slotsRemaining > 2 && r() < 0.8) {
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg + 2 && slotsRemaining > 3 && r() < 0.5) {
      return { passed: true, amount: 0 };
    }

    const humanLikelyBid =
      player.rating >= 93
        ? Math.ceil(perSlot * 1.5)
        : player.rating >= 88
          ? Math.ceil(perSlot * 0.9)
          : Math.ceil(perSlot * 0.5);
    bid = Math.max(bid, humanLikelyBid + 1);

    const aboveAvg = player.rating - avg;
    if (aboveAvg > 8) bid *= 1.35;
    else if (aboveAvg > 4) bid *= 1.15;
    else if (aboveAvg > 0) bid *= 0.8;
    else bid *= 0.5;

    if (aboveAvg <= 4 && slotsRemaining > 2) {
      bid = Math.min(bid, perSlot * 1.3);
    }

    const ssMinBid =
      player.rating >= 95
        ? 6
        : player.rating >= 93
          ? 5
          : player.rating >= 90
            ? 4
            : player.rating >= 87
              ? 3
              : player.rating >= 83
                ? 2
                : 0;
    bid = Math.max(bid, Math.min(ssMinBid, budget));
  } else if (level <= 5) {
    // ── HALL OF FAME: tighter counters, chemistry hunting ──────────
    // Everything All-NBA does, but sharper and with chemistry bias.
    if (player.rating < avg - 2 && slotsRemaining > 1) {
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg + 1 && slotsRemaining > 2 && r() < 0.85) {
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg + 3 && slotsRemaining > 3 && r() < 0.6) {
      return { passed: true, amount: 0 };
    }

    // Tight counter-bidding
    const humanLikelyBid =
      player.rating >= 93
        ? Math.ceil(perSlot * 1.8)
        : player.rating >= 88
          ? Math.ceil(perSlot * 1.1)
          : Math.ceil(perSlot * 0.6);
    bid = Math.max(bid, humanLikelyBid + 1);

    const aboveAvg = player.rating - avg;
    if (aboveAvg > 6) bid *= 1.5;
    else if (aboveAvg > 3) bid *= 1.25;
    else if (aboveAvg > 0) bid *= 0.75;
    else bid *= 0.4;

    // Chemistry hunting: HoF CPU actively seeks teammates
    if (cpuRoster) {
      const { hasTeammate, teammateCount } = wouldCreateChemistry(player, cpuRoster, category);
      if (hasTeammate) bid *= teammateCount >= 2 ? 1.4 : 1.25;
    }

    // Position priority
    if (cpuRoster) {
      const openSlots: number[] = [];
      for (let i = 0; i < cpuRoster.length; i++) {
        if (!cpuRoster[i]) openSlots.push(i);
      }
      let bestPen = Infinity;
      for (const idx of openSlots) {
        const p = slotPenalty(player.positions, idx);
        if (p < bestPen) bestPen = p;
      }
      if (bestPen === 0) bid *= 1.2;
      else if (bestPen >= 5) bid *= 0.4;
    }

    const hofMinBid =
      player.rating >= 95
        ? 7
        : player.rating >= 93
          ? 6
          : player.rating >= 90
            ? 5
            : player.rating >= 87
              ? 4
              : player.rating >= 83
                ? 2
                : 0;
    bid = Math.max(bid, Math.min(hofMinBid, budget));
  } else {
    // ── LEGEND: near-perfect play, reads your budget ───────────────
    // Knows roughly what you can afford and bids just above it.
    // Never wastes money. Only bids on players that improve the roster.
    if (player.rating < avg && slotsRemaining > 1) {
      return { passed: true, amount: 0 };
    }
    if (player.rating < avg + 2 && slotsRemaining > 2 && r() < 0.9) {
      return { passed: true, amount: 0 };
    }

    // Budget-reading counter-bid: estimates opponent's per-slot spend and goes just above.
    const oppAvail = oppPerSlot;
    const readBid =
      player.rating >= 93
        ? Math.ceil(oppAvail * 0.6) + 2
        : player.rating >= 88
          ? Math.ceil(oppAvail * 0.4) + 1
          : Math.ceil(oppAvail * 0.25) + 1;
    bid = Math.max(bid, readBid);

    const aboveAvg = player.rating - avg;
    if (aboveAvg > 5) bid *= 1.6;
    else if (aboveAvg > 2) bid *= 1.3;
    else bid *= 0.6;

    // Chemistry + position priority (combined)
    if (cpuRoster) {
      const { hasTeammate, teammateCount } = wouldCreateChemistry(player, cpuRoster, category);
      if (hasTeammate) bid *= teammateCount >= 2 ? 1.5 : 1.3;
      const openSlots: number[] = [];
      for (let i = 0; i < cpuRoster.length; i++) {
        if (!cpuRoster[i]) openSlots.push(i);
      }
      let bestPen = Infinity;
      for (const idx of openSlots) {
        const p = slotPenalty(player.positions, idx);
        if (p < bestPen) bestPen = p;
      }
      if (bestPen === 0) bid *= 1.25;
      else if (bestPen >= 3) bid *= 0.3; // Legend CPU almost never takes bad-fit players
    }

    // Brutal min floors
    const legendMinBid =
      player.rating >= 95
        ? 8
        : player.rating >= 93
          ? 7
          : player.rating >= 90
            ? 5
            : player.rating >= 87
              ? 4
              : player.rating >= 83
                ? 3
                : 1;
    bid = Math.max(bid, Math.min(legendMinBid, budget));
  }

  bid = Math.max(0, Math.min(bid, budget));
  return { passed: false, amount: capToOpponent(Math.round(bid), difficulty, opponentBudget, opponentSlotsRemaining) };
}

/** How a CPU tier writes its sealed list. */
export interface SealedStyle {
  /** Multiplier on players clearly above the pool average, and on the rest. */
  star: number;
  role: number;
  /** Price players more steadily (0.9x–1.3x instead of 0.7x–1.5x) and skip the lowballs. */
  steady?: boolean;
  /** Bids this much on the players it should pass on, buying scrubs it doesn't need. */
  scrubBid?: number;
}

/**
 * The seven tiers. Measured over seeded 8-GM sealed drafts, each tier wins
 * more often than the one below it (scratch sims, not shipped): buying
 * scrubs and spending early lose, leaning money onto the stars wins.
 */
export const SEALED_STYLES: Record<Exclude<CpuDifficulty, "easy" | "medium" | "hard">, SealedStyle> = {
  rookie: { star: 1, role: 1.3, scrubBid: 3 },
  pro: { star: 1, role: 1, scrubBid: 2 },
  starter: { star: 1, role: 1 },
  "all-star": { star: 1.2, role: 0.85 },
  superstar: { star: 1.4, role: 0.75 },
  "hall-of-fame": { star: 1.7, role: 0.6, steady: true },
  legend: { star: 2, role: 0.5, steady: true },
};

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
export function generateCpuSealedList(
  state: GroupState,
  seatIndex: number,
  difficulty: CpuDifficulty = "medium",
): GroupLine[] {
  return sealedListWith(state, seatIndex, SEALED_STYLES[normalizeDifficulty(difficulty)]);
}

export function sealedListWith(state: GroupState, seatIndex: number, style: SealedStyle): GroupLine[] {
  const pool = state.pool;
  const avgRating = pool.reduce((sum, p) => sum + p.rating, 0) / pool.length;
  const numGMs = state.seats.length;
  // Per-CPU random stream so each CPU gets different values
  const r = (tag: string) => random(`sealed:${seatIndex}:${tag}`);

  const VALUE_MUL = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;
  const { star, role, steady = false, scrubBid } = style;
  const scrub = (player: Player): GroupLine =>
    scrubBid
      ? { player_id: player.id, passed: false, amount: scrubBid }
      : { player_id: player.id, passed: true, amount: 0 };

  return pool.map((player) => {
    // Base value from rating
    const trueValue = (player.rating / 100) * VALUE_MUL;
    const variance = steady ? 1 + (r(`v:${player.id}`) * 0.4 - 0.1) : 1 + (r(`v:${player.id}`) * 0.8 - 0.3); // 0.9x to 1.3x, else 0.7x to 1.5x
    let bid = trueValue * variance;

    // Pool-quality awareness: bid more on players above average
    const aboveAvg = (player.rating - avgRating) / 10;
    bid *= 1 + aboveAvg * 0.2;

    // Competition multiplier: more GMs = need to bid higher to win
    // In a 8-GM draft you need to outbid 7 others; in 3-GM only 2
    const competitionFactor = 1 + (numGMs - 2) * 0.08;
    bid *= competitionFactor;

    // Pass on genuinely bad players (below avg by a lot)
    if (player.rating < avgRating - 8 && r(`pass:${player.id}`) < 0.6) return scrub(player);
    if (player.rating < avgRating - 4 && r(`pass2:${player.id}`) < 0.25) return scrub(player);

    // The tier's style.
    bid *= aboveAvg > 0.5 ? star : role;

    // Personality variance: occasional splurge or lowball
    if (player.rating >= 92 && r(`splurge:${player.id}`) < 0.2) {
      bid *= 1.4 + r(`splurge2:${player.id}`) * 0.5; // superstar splurge
    } else if (!steady && player.rating < 80 && r(`low:${player.id}`) < 0.15) {
      bid *= 0.4; // meh, lowball
    }

    // Floor: never bid $0 on a player you want — bid at least $1 on anyone 80+
    if (player.rating >= 80) bid = Math.max(bid, 1);

    // Cap: don't bid more than the full budget on any one player
    bid = Math.min(Math.max(0, Math.round(bid)), STARTING_BUDGET);

    return { player_id: player.id, passed: false, amount: bid };
  });
}

// ── Big-roster bidding (Full GM) ───────────────────────────────────────
// The standard AI is tuned for five equally important slots. In a 13-man
// draft the slots are not equal (a Star counts double, the deep bench
// barely at all), so the CPU prices each player by the share of the
// roster's total impact he is likely to carry, and spends its money in
// that proportion. That keeps money back for the stars still to come
// instead of overpaying early for bench players.

/** How hard each tier bids relative to a player's fair share of its money. */
const BIG_ROSTER_AGGRESSION: Record<string, number> = {
  rookie: 0.55,
  pro: 0.75,
  starter: 0.95,
  "all-star": 1.1,
  superstar: 1.2,
  "hall-of-fame": 1.3,
  legend: 1.35,
  easy: 0.75,
  medium: 0.95,
  hard: 1.2,
};

export interface BigRosterContext {
  /** Impact weight of each roster slot, starters first (Full GM: 1,1,1,1,1,0.8,…). */
  slotWeights: readonly number[];
  /** Players still to be drafted, including the one up for bid. */
  remaining: Player[];
}

/** Impact by final rank on the roster: slot weights sorted high to low, with the Star ×2 and two Co-Stars ×1.5. */
function rankImpact(slotWeights: readonly number[]): number[] {
  return [...slotWeights].sort((a, b) => b - a).map((w, i) => w * (i === 0 ? 2 : i <= 2 ? 1.5 : 1));
}

export function getBigRosterCpuBid(params: CpuBidParams, ctx: BigRosterContext): CpuDecision {
  const { player, budget, slotsRemaining, opponentBudget, cpuRoster, difficulty = "starter" } = params;
  if (slotsRemaining <= 0) return { passed: true, amount: 0 };
  if (budget <= 0) return { passed: false, amount: 0 };
  const r = (tag: string) => random(`cpu-big:${player.id}:${tag}`);

  const impact = rankImpact(ctx.slotWeights);
  const others = ctx.remaining.filter((p) => p.id !== player.id);
  const mine = (cpuRoster ?? []).filter((e): e is NonNullable<typeof e> => e !== null).map((e) => e.player);

  // Where a player would rank on the finished roster: behind the CPU's own
  // better players, and about half of the better players still to come.
  const projectedRank = (rating: number, exclude: number) =>
    mine.filter((p) => p.id !== exclude && p.rating > rating).length +
    Math.floor(others.filter((p) => p.id !== exclude && p.rating > rating).length / 2);

  // Ranks already taken by the CPU's players; the rest are what its money is for.
  const taken = new Set<number>();
  for (const p of [...mine].sort((a, b) => b.rating - a.rating)) {
    let k = Math.min(projectedRank(p.rating, p.id), impact.length - 1);
    while (taken.has(k) && k < impact.length - 1) k++;
    taken.add(k);
  }
  const open = impact.map((_, k) => k).filter((k) => !taken.has(k));
  if (open.length === 0) return { passed: false, amount: 0 };
  // Starter tier and up save roster spots for better players: anyone in the
  // bottom half of what's left isn't worth a slot yet. (If neither side
  // wants him he goes back in the queue, then to a coin flip.)
  const betterLeft = others.filter((p) => p.rating > player.rating).length;
  const savesSlots = difficulty !== "rookie" && difficulty !== "pro" && difficulty !== "easy";
  if (savesSlots && slotsRemaining > 1 && betterLeft >= Math.ceil(ctx.remaining.length / 2)) {
    return { passed: true, amount: 0 };
  }

  const want = Math.min(projectedRank(player.rating, player.id), impact.length - 1);
  const slot = open.find((k) => k >= want) ?? open[open.length - 1];
  const share = impact[slot] / open.reduce((sum, k) => sum + impact[k], 0);

  const aggression = BIG_ROSTER_AGGRESSION[difficulty] ?? 1;
  const spread = difficulty === "rookie" ? 0.45 : difficulty === "pro" ? 0.3 : 0.2;
  let bid = budget * share * aggression * (1 - spread + r("v") * 2 * spread);

  // Rookies sometimes lose interest in a star; everyone else wants them.
  if (difficulty === "rookie" && slot <= 2 && r("skip") < 0.15) bid *= 0.3;

  // The top tiers read your budget: never pay more than it takes to beat
  // what you can still spend, and grab anything you can't afford for $1.
  const reads = READS_BUDGET.has(normalizeDifficulty(difficulty));
  if (opponentBudget !== undefined) {
    if (opponentBudget <= 0 && bid >= 0.5) bid = 1;
    else if (reads && bid > opponentBudget + 1) bid = opponentBudget + 1;
  }

  // Last open slot: the money has nothing else to buy.
  if (slotsRemaining === 1)
    bid = Math.max(bid, Math.min(budget, opponentBudget !== undefined ? opponentBudget + 1 : budget));

  return {
    passed: false,
    amount: capToOpponent(
      Math.max(0, Math.min(budget, Math.round(bid))),
      difficulty,
      opponentBudget,
      params.opponentSlotsRemaining,
    ),
  };
}
