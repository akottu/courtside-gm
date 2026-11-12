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
  CPU_LOSS: 25,
  PVP_WIN: 500,
  PVP_LOSS: 100,

  // Bonuses (added on top of win/loss)
  SWEEP_BONUS: 50,       // 4-0 win
  GAME7_WIN_BONUS: 75,   // Win in 7 games

  // Daily Missions
  MISSION_COMPLETE: 50,
  ALL_MISSIONS_BONUS: 100, // Extra bonus for completing all 3 daily

  // Weekly Missions
  WEEKLY_MISSION_COMPLETE: 150,
  ALL_WEEKLY_MISSIONS_BONUS: 300, // Extra bonus for completing all 3 weekly

  // Streaks
  STREAK_DAY: 25,        // Per day of streak maintained

  // Cosmetic costs
  JERSEY_COST: 150,      // Per jersey avatar

  // Tournament placement
  TOURNAMENT_1ST: 500,
  TOURNAMENT_2ND: 300,
  TOURNAMENT_3RD: 150,   // 3rd-4th
  TOURNAMENT_5TH: 50,    // 5th-8th

  // Daily draft leaderboard (top 3 by team rating, wins only)
  // Modest bonus on top of the 100 CPU_WIN they already earn
  DAILY_1ST: 100,
  DAILY_2ND: 50,
  DAILY_3RD: 25,

  // Weekly challenge leaderboard (top 5 by team rating, wins only)
  CHALLENGE_1ST: 1000,
  CHALLENGE_2ND: 500,
  CHALLENGE_3RD: 300,
  CHALLENGE_4TH: 150,
  CHALLENGE_5TH: 75,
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

/** Calculate coins earned from a single game result. */
export function gameCoins(opts: {
  won: boolean;
  isPvp: boolean;
  seriesResult: string; // e.g. "4-0", "4-3"
}): { total: number; breakdown: { label: string; amount: number }[] } {
  const breakdown: { label: string; amount: number }[] = [];

  // Base reward
  const base = opts.isPvp
    ? (opts.won ? COINS.PVP_WIN : COINS.PVP_LOSS)
    : (opts.won ? COINS.CPU_WIN : COINS.CPU_LOSS);
  breakdown.push({
    label: opts.isPvp ? (opts.won ? "PvP Win" : "PvP Loss") : (opts.won ? "Win" : "Loss"),
    amount: base,
  });

  // Sweep bonus
  if (opts.won && opts.seriesResult === "4-0") {
    breakdown.push({ label: "Sweep", amount: COINS.SWEEP_BONUS });
  }

  // Game 7 win bonus
  if (opts.won && opts.seriesResult === "4-3") {
    breakdown.push({ label: "Game 7 Hero", amount: COINS.GAME7_WIN_BONUS });
  }

  const total = breakdown.reduce((sum, b) => sum + b.amount, 0);
  return { total, breakdown };
}
