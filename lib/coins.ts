/**
 * Currency system — earn coins from gameplay, spend on unlocking pools.
 *
 * Win tiers (poolUnlocks.ts) still gate which pools BECOME available.
 * Coins are then spent to purchase individual pools within unlocked tiers.
 */

// ── Earning rates ──────────────────────────────────────────────────

export const COINS = {
  /** Starting balance for new users */
  STARTING_BALANCE: 200,

  // Game results
  CPU_WIN: 100,
  CPU_LOSS: 25, // every game pays something (times the CPU level, like a win)
  PVP_WIN: 500,
  PVP_LOSS: 100,

  // Bonuses (added on top of win/loss)
  SWEEP_BONUS: 50, // 4-0 win
  GAME7_WIN_BONUS: 75, // Win in 7 games

  // Daily Missions
  MISSION_COMPLETE: 50,
  ALL_MISSIONS_BONUS: 100, // Extra bonus for completing all 3 daily

  // Weekly Missions
  WEEKLY_MISSION_COMPLETE: 150,
  ALL_WEEKLY_MISSIONS_BONUS: 300, // Extra bonus for completing all 3 weekly
  MONTHLY_MISSION_COMPLETE: 500,
  ALL_MONTHLY_MISSIONS_BONUS: 1000, // Extra bonus for completing all 3 monthly

  // Streaks
  STREAK_DAY: 25, // Per day of streak maintained

  // Cosmetic costs
  JERSEY_COST: 150, // Per jersey avatar

  // Tournament placement
  TOURNAMENT_1ST: 500,
  TOURNAMENT_2ND: 300,
  TOURNAMENT_3RD: 150, // 3rd-4th
  TOURNAMENT_5TH: 50, // 5th-8th

  // Daily draft leaderboard (top 5 by team rating, wins only)
  // Big incentive to play dailies and compete for the top spot
  DAILY_1ST: 500,
  DAILY_2ND: 250,
  DAILY_3RD: 100,
  DAILY_4TH: 50,
  DAILY_5TH: 25,

  // Weekly challenge leaderboard (top 5 by team rating, wins only)
  CHALLENGE_1ST: 1000,
  CHALLENGE_2ND: 500,
  CHALLENGE_3RD: 300,
  CHALLENGE_4TH: 150,
  CHALLENGE_5TH: 75,

  // Franchise of the Month playoffs (the top 8 teams by score)
  FRANCHISE_CHAMPION: 3000,
  FRANCHISE_FINALIST: 1500,
  FRANCHISE_SEMIFINAL: 750,
  FRANCHISE_QUARTERFINAL: 300,
} as const;

// ── Pool costs by tier ─────────────────────────────────────────────

export const POOL_COST: Record<string, number> = {
  Starter: 0,
  Rookie: 200,
  Veteran: 500,
  "All-Star": 1000,
  Superstar: 2000,
  Legend: 5000,
};

// ── Helpers ─────────────────────────────────────────────────────────

/** Difficulty coin multipliers (7 tiers + legacy aliases). */
export const DIFFICULTY_MULTIPLIER: Record<string, number> = {
  rookie: 0.25,
  pro: 0.5,
  starter: 1,
  "all-star": 1.5,
  superstar: 2,
  "hall-of-fame": 3,
  legend: 4,
  // Legacy aliases
  easy: 0.5,
  medium: 1,
  hard: 2,
};

/** Calculate coins earned from a single game result. */
export function gameCoins(opts: {
  won: boolean;
  isPvp: boolean;
  seriesResult: string; // e.g. "4-0", "4-3"
  difficulty?: string;
}): { total: number; breakdown: { label: string; amount: number }[] } {
  const breakdown: { label: string; amount: number }[] = [];
  const multiplier = opts.isPvp ? 1 : (DIFFICULTY_MULTIPLIER[opts.difficulty ?? "medium"] ?? 1);

  // Base reward (multiplied by difficulty)
  const rawBase = opts.isPvp ? (opts.won ? COINS.PVP_WIN : COINS.PVP_LOSS) : opts.won ? COINS.CPU_WIN : COINS.CPU_LOSS;
  const base = Math.round(rawBase * multiplier);
  const diffLabel = !opts.isPvp && opts.difficulty && multiplier !== 1 ? ` (${multiplier}x)` : "";
  breakdown.push({
    label: opts.isPvp ? (opts.won ? "PvP Win" : "PvP Loss") : opts.won ? `Win${diffLabel}` : `Loss${diffLabel}`,
    amount: base,
  });

  // Sweep bonus (not multiplied — flat reward)
  if (opts.won && opts.seriesResult === "4-0") {
    breakdown.push({ label: "Sweep", amount: COINS.SWEEP_BONUS });
  }

  // Game 7 win bonus (not multiplied — flat reward)
  if (opts.won && opts.seriesResult === "4-3") {
    breakdown.push({ label: "Game 7 Hero", amount: COINS.GAME7_WIN_BONUS });
  }

  const total = breakdown.reduce((sum, b) => sum + b.amount, 0);
  return { total, breakdown };
}
