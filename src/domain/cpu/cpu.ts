import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Roster } from "@/domain/types";
import type { GroupLine, GroupState } from "@/domain/pvp/groupDraft";
import { chemistryBoost, wouldCreateChemistry } from "@/domain/draft/chemistry";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { random, withSeed } from "@/domain/rng";
import { resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { teamStrength } from "@/domain/simulation/simulation";
import { SEALED_STRATEGY } from "./cpuStrategies";
import { sealedInStyle } from "./cpuStyles";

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
 * How well each level plays, the same in every mode: 0 (hopeless) to 1 (as
 * sharp as the brain gets). What each level is trying to do is learned per
 * mode (src/domain/cpu/cpuStrategies); this is how well it does it.
 */
export const CPU_LADDER: Record<CpuTier, number> = {
  rookie: 0,
  pro: 0.25,
  starter: 0.45,
  "all-star": 0.6,
  superstar: 0.75,
  "hall-of-fame": 0.88,
  legend: 1,
};

/** How far off (rating points, one standard deviation) a CPU of this sharpness judges a player. */
export const eyeAt = (sharpness: number) => 16 * (1 - Math.max(0, Math.min(1, sharpness))) ** 1.4;

/** Whether a group seat's user_id is a CPU GM's ("cpu-<tier>-<uuid>"). */
export const isCpuSeatId = (userId: string): boolean => userId.startsWith("cpu-");

/**
 * A group CPU seat's tier, from its user_id ("cpu-<tier>-<uuid>"). Seats made
 * before the seven tiers say easy, medium or hard (Pro, Starter, All-NBA).
 */
export function cpuSeatTier(userId: string): CpuTier {
  const tier = [...CPU_TIER_IDS, "easy", "medium", "hard"].find((t) => userId.startsWith(`cpu-${t}-`));
  return normalizeDifficulty((tier as CpuDifficulty | undefined) ?? "starter");
}

/**
 * A difficulty from a URL parameter, or the fallback when it's missing or
 * unknown. The old ids (easy, medium, hard) are read as their tiers, as
 * cpuSeatTier reads them.
 */
export function parseDifficulty(value: string | null | undefined, fallback: CpuDifficulty): CpuDifficulty {
  const known = [...CPU_TIER_IDS, "easy", "medium", "hard"] as string[];
  return known.includes(value ?? "") ? normalizeDifficulty(value as CpuDifficulty) : fallback;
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
  const tier = (id &&
    (Object.hasOwn(CPU_TIER_COLORS, id) ? id : Object.hasOwn(legacy, id) ? legacy[id] : undefined)) as
    CpuTier | undefined;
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
    // Passes on good players by mistake (never on the last slot)
    if (slotsRemaining > 1 && player.rating >= 85 && r() < 0.2) {
      return { passed: true, amount: 0 };
    }
    // Overbids on bad players
    if (player.rating < 78) {
      bid *= 1.5 + r() * 1.0;
    }
  } else if (level <= 1) {
    // ── PRO: loose, underbids, basic awareness ─────────────────────
    bid *= 0.6 + r() * 0.25;
    if (slotsRemaining > 1 && player.rating >= 80 && player.rating < 90 && r() < 0.12) {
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
  /** Everything it bids, scaled (1: as priced). */
  scale?: number;
  /** How far below the pool's average rating a player can be before it usually passes on him (8). */
  passBelow?: number;
  /** How far off it judges each player (rating points, one standard deviation): its level's eye. */
  eye?: number;
  /**
   * How much its prices wander, 0 (exact) to 1 (a beginner's): sets the
   * spread of its random price factor (±0.05 to ±0.4 around 1.1x) and how
   * often it splurges on a star or lowballs a role player on a whim. Without
   * it, `steady` decides (0.2 steady, 1 not).
   */
  wobble?: number;
}

/**
 * The seven tiers' first, hand-made list styles: where the self-play
 * learning starts (scripts/cpu/sealed-learn.ts). Lists now use each mode's
 * learned style by level (sealedStyleFor); Rookie's here is the beginner's end.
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
  const tier = normalizeDifficulty(difficulty) as CpuTier;
  const mode = state.rule === "median" ? "read-the-room" : "sealed-list";
  const style = sealedStyleFor(mode, tier);
  const list = sealedListWith(state, seatIndex, style);
  const looks = SEALED_LOOKS[tier];
  return looks > 0 ? refineSealedList(state, seatIndex, list, looks, style.eye ?? 0) : list;
}

/**
 * How many imagined tables of rivals a level tests its list against before
 * handing it in (a Rookie none): the sharper it is, the more it checks how its
 * bids would play out, and it judges the teams it would end up with by its own eye.
 */
export const SEALED_LOOKS: Record<CpuTier, number> = {
  rookie: 0,
  pro: 1,
  starter: 1,
  "all-star": 2,
  superstar: 2,
  "hall-of-fame": 3,
  legend: 4,
};

/** How a CPU imagines its rivals' lists: plain styles, judged a little off. */
const RIVAL_STYLE: SealedStyle = { star: 1, role: 1, scale: 1, passBelow: 8, eye: 4, wobble: 0.5 };
/** The players (the pool's best) whose bids a refining level reconsiders. */
const REFINE_TOP = 20;

/**
 * A sharp level's list, tested before it's handed in: it imagines `looks`
 * tables of rivals' lists, settles the draft against each, and for each of
 * the pool's best players tries passing, bidding less and bidding more,
 * keeping any change that gives it a stronger team on average, as its eye
 * (rating points off, one standard deviation) judges the players.
 */
export function refineSealedList(
  state: GroupState,
  seat: number,
  list: GroupLine[],
  looks: number,
  eye = 0,
): GroupLine[] {
  const seenRating = new Map(
    state.pool.map((p) => {
      const u = Math.max(random(`sealed:${seat}:eye-u:${p.id}`), 1e-9);
      const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random(`sealed:${seat}:eye-v:${p.id}`));
      return [p.id, p.rating + eye * z];
    }),
  );
  const judged = (roster: Roster): Roster =>
    roster.map((e) =>
      e ? { ...e, player: { ...e.player, rating: seenRating.get(e.player.id) ?? e.player.rating } } : e,
    );
  const poolKey = state.pool.map((p) => p.id).join(".");
  if (!(looks > 0)) return list;
  const tables = Array.from({ length: Math.floor(looks) }, (_, k) =>
    withSeed(`sealed-look:${seat}:${k}:${poolKey}`, () =>
      state.seats.map((_, s) => (s === seat ? [] : sealedListWith(state, s, RIVAL_STYLE))),
    ),
  );
  const score = (mine: GroupLine[]) =>
    tables.reduce((sum, t) => {
      const done = resolveGroupDraft(
        state,
        t.map((l, s) => (s === seat ? mine : l)),
      );
      const roster = judged(done.seats[seat].roster);
      return sum + teamStrength(roster) + chemistryBoost(roster, state.category);
    }, 0) / tables.length;
  let best = list;
  let bestScore = score(best);
  const top = [...state.pool].sort((a, b) => b.rating - a.rating).slice(0, REFINE_TOP);
  for (const player of top) {
    const i = best.findIndex((l) => l.player_id === player.id);
    if (i < 0) continue;
    const now = best[i];
    const base = now.passed ? 0 : now.amount;
    const tries = new Set([-1, Math.round(base * 0.6), Math.round(base * 1.5) + 1, base - 2, base + 2]);
    for (const amount of Array.from(tries)) {
      if (amount < -1 || amount > STARTING_BUDGET) continue;
      if (amount === -1 ? now.passed : !now.passed && amount === now.amount) continue;
      const next = best.map((l, j) =>
        j === i ? (amount === -1 ? { ...l, passed: true, amount: 0 } : { ...l, passed: false, amount }) : l,
      );
      const v = score(next);
      if (v > bestScore + 1e-9) {
        bestScore = v;
        best = next;
      }
    }
  }
  return best;
}

/** The plain list style, where a level's learning starts (scripts/cpu/sealed-learn.ts). */
export const SEALED_DEFAULT: Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">> = {
  star: 1,
  role: 1,
  scale: 1,
  passBelow: 8,
};

/**
 * A level's list style in a sealed group mode: what that level learned works
 * there (src/domain/cpu/cpuStrategies SEALED_STRATEGY), kept inside its
 * level's style (src/domain/cpu/cpuStyles), judged with its level's eye,
 * priced steadily from All-Star up.
 */
export function sealedStyleFor(mode: "sealed-list" | "read-the-room", difficulty: CpuDifficulty): SealedStyle {
  const tier = normalizeDifficulty(difficulty) as CpuTier;
  const x = CPU_LADDER[tier];
  return {
    ...sealedInStyle(tier, SEALED_STRATEGY[mode]?.[tier] ?? SEALED_DEFAULT),
    eye: eyeAt(x),
    steady: x >= 0.6,
    wobble: 1 - x,
  };
}

export function sealedListWith(state: GroupState, seatIndex: number, style: SealedStyle): GroupLine[] {
  const pool = state.pool;
  const avgRating = pool.reduce((sum, p) => sum + p.rating, 0) / pool.length;
  const numGMs = state.seats.length;
  // Per-CPU random stream so each CPU gets different values
  const r = (tag: string) => random(`sealed:${seatIndex}:${tag}`);

  const VALUE_MUL = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;
  const { star, role, steady = false, scrubBid, scale = 1, passBelow = 8, eye = 0 } = style;
  const wobble = Math.max(0, Math.min(1, style.wobble ?? (steady ? 0.2 : 1)));
  // Its read of each player: the rating, give or take its eye.
  const seenOf = (player: Player) => {
    if (eye <= 0) return player.rating;
    const u = Math.max(r(`eye-u:${player.id}`), 1e-9);
    return player.rating + eye * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r(`eye-v:${player.id}`));
  };
  const scrub = (player: Player): GroupLine =>
    scrubBid
      ? { player_id: player.id, passed: false, amount: scrubBid }
      : { player_id: player.id, passed: true, amount: 0 };

  return pool.map((actual) => {
    const player = { ...actual, rating: seenOf(actual) };
    // Base value from rating
    const trueValue = (player.rating / 100) * VALUE_MUL;
    // 1.1x give or take (±0.05 for an exact pricer, ±0.4 for a beginner).
    const variance = 1.1 + (2 * r(`v:${player.id}`) - 1) * (0.05 + 0.35 * wobble);
    let bid = trueValue * variance;

    // Pool-quality awareness: bid more on players above average
    const aboveAvg = (player.rating - avgRating) / 10;
    bid *= 1 + aboveAvg * 0.2;

    // Competition multiplier: more GMs = need to bid higher to win
    // In a 8-GM draft you need to outbid 7 others; in 3-GM only 2
    const competitionFactor = 1 + (numGMs - 2) * 0.08;
    bid *= competitionFactor;

    // Pass on genuinely bad players (below avg by a lot)
    if (player.rating < avgRating - passBelow && r(`pass:${player.id}`) < 0.6) return scrub(player);
    if (player.rating < avgRating - passBelow / 2 && r(`pass2:${player.id}`) < 0.25) return scrub(player);

    // The tier's style.
    bid *= (aboveAvg > 0.5 ? star : role) * scale;

    // Personality variance: occasional splurge or lowball
    if (player.rating >= 92 && r(`splurge:${player.id}`) < 0.2 * wobble) {
      bid *= 1.4 + r(`splurge2:${player.id}`) * 0.5; // superstar splurge
    } else if (player.rating < 80 && r(`low:${player.id}`) < 0.15 * wobble) {
      bid *= 0.4; // meh, lowball
    }

    // Floor: never bid $0 on a player you want — bid at least $1 on anyone 80+
    if (player.rating >= 80) bid = Math.max(bid, 1);

    // Cap: don't bid more than the full budget on any one player
    bid = Math.min(Math.max(0, Math.round(bid)), STARTING_BUDGET);

    return { player_id: player.id, passed: false, amount: bid };
  });
}

export interface BigRosterContext {
  /** Impact weight of each roster slot, starters first (Full GM: 1,1,1,1,1,0.8,…). */
  slotWeights: readonly number[];
  /** Players still to be drafted, including the one up for bid. */
  remaining: Player[];
}
