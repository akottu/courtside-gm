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
  CPU_LOSS: 25, // every game pays something
  // The same as against a CPU: what you play only changes how far your rating moves.
  PVP_WIN: 100,
  PVP_LOSS: 25,
  /** A day's puzzle (Perfect Team, Higher or Lower, the Grid, Connections, Power Golf, Rescue Job), first try:
   *  a win's coins for beating it, a loss's for trying, and between them for a draw. */
  PUZZLE_DRAW: 50,

  /** Standard is the main game: its game coins (win, loss and bonuses) are worth this many times more. */
  STANDARD_MULTIPLIER: 2,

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

  // Invite links: when a friend you invited finishes their first game, you get
  // REFERRAL_REWARD and they get REFERRAL_WELCOME. Paid for at most
  // MAX_PAID_REFERRALS friends, and only for accounts under REFERRAL_WINDOW_DAYS old.
  REFERRAL_REWARD: 300,
  REFERRAL_WELCOME: 200,
  MAX_PAID_REFERRALS: 10,
  REFERRAL_WINDOW_DAYS: 7,

  // Streaks
  STREAK_DAY: 25, // Per day of streak maintained
  POLL_VOTE: 100, // Voting on the home page's daily poll (signed in), once a day
  FEATURED_GM: 100, // Being yesterday's Featured GM (GM of the Day), paid once the day's closed
  GAUNTLET_LEVEL: 100, // Gauntlet: each level cleared (every 5 rounds won in a row, and every 5 Legend rounds after)

  // Cosmetic costs
  JERSEY_COST: 150, // Per jersey avatar
  /** Most coins one player can earn per Eastern day from games, missions and streaks (hourly standings pay aside). */
  DAILY_CAP: 5000,
  /** Premium cosmetics (src/domain/progression/premiumCosmetics): tier I, II and III of a ring or name
   *  color (each upgrade paid on its own), and the three price levels of courts and headers. */
  PREMIUM_TIERS: [2000, 5000, 10000] as const,
  /** Every cosmetic's tiers II and III (src/domain/progression/cosmeticTiers): tier I's price times these,
   *  each upgrade paid on its own, rounded to 50 and never more than TIER_PRICE_CAP. */
  TIER_PRICE_STEPS: [1, 2.5, 5] as const,
  TIER_PRICE_CAP: 25000,

  // Daily draft leaderboard (top 5 by power, wins only)
  // Big incentive to play dailies and compete for the top spot
  DAILY_1ST: 500,
  DAILY_2ND: 250,
  DAILY_3RD: 100,
  DAILY_4TH: 50,
  DAILY_5TH: 25,

  // Weekly challenge leaderboard (top 5 by power, wins only)
  CHALLENGE_1ST: 1000,
  CHALLENGE_2ND: 500,
  CHALLENGE_3RD: 300,
  CHALLENGE_4TH: 150,
  CHALLENGE_5TH: 75,

  // Mode of the Week leaderboard (one ranked try each: wins, then margin, then power)
  MODE_WEEK_1ST: 1000,
  MODE_WEEK_2ND: 500,
  MODE_WEEK_3RD: 300,
  MODE_WEEK_4TH: 150,
  MODE_WEEK_5TH: 75,

  // Franchise of the Month playoffs (the top 8 teams by score)
  FRANCHISE_CHAMPION: 3000,
  FRANCHISE_FINALIST: 1500,
  FRANCHISE_SEMIFINAL: 750,
  FRANCHISE_QUARTERFINAL: 300,
} as const;

/** What the Daily Draft board pays, 1st to 5th (the day after). */
export const DAILY_PRIZES = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD, COINS.DAILY_4TH, COINS.DAILY_5TH];
/** What the Weekly Challenge board pays, 1st to 5th (when the week ends). */
export const CHALLENGE_PRIZES = [
  COINS.CHALLENGE_1ST,
  COINS.CHALLENGE_2ND,
  COINS.CHALLENGE_3RD,
  COINS.CHALLENGE_4TH,
  COINS.CHALLENGE_5TH,
];

/** What the Mode of the Week board pays, 1st to 5th (when the week ends). */
export const MODE_WEEK_PRIZES = [
  COINS.MODE_WEEK_1ST,
  COINS.MODE_WEEK_2ND,
  COINS.MODE_WEEK_3RD,
  COINS.MODE_WEEK_4TH,
  COINS.MODE_WEEK_5TH,
];

/** A group game (Playoff Run, The Cut) pays like any game: a win's coins for 1st, a loss's for everyone else. */
export const groupPlaceCoins = (place: number) => (place === 1 ? COINS.CPU_WIN : COINS.CPU_LOSS);
/** The same, as a board's prize list. */
export const GROUP_PRIZES = [
  { label: "1st", coins: COINS.CPU_WIN },
  { label: "Everyone else", coins: COINS.CPU_LOSS },
];

/** The Cut pays by survival instead: this much for every round you're still in after... */
export const CUT_ROUND_COINS = 25;
/** ...and this on top for the last GM standing. */
export const CUT_WIN_COINS = 100;
export const cutCoins = (roundsSurvived: number, won: boolean) =>
  CUT_ROUND_COINS * Math.max(0, roundsSurvived) + (won ? CUT_WIN_COINS : 0);
/** The same, as a board's prize list. */
export const CUT_PRIZES = [
  { label: "Each round survived", coins: CUT_ROUND_COINS },
  { label: "Last one standing, on top", coins: CUT_WIN_COINS },
];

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
  /** Standard (vs the CPU, the Daily, the Weekly or head-to-head): pays STANDARD_MULTIPLIER times as much. */
  standard?: boolean;
  /** Kept for callers; coins no longer depend on the CPU level (your rating does). */
  difficulty?: string;
}): { total: number; breakdown: { label: string; amount: number }[] } {
  const breakdown: { label: string; amount: number }[] = [];
  const x = opts.standard ? COINS.STANDARD_MULTIPLIER : 1;
  // The same for every opponent, a CPU at any level or a person: 100 a win,
  // 25 a loss (twice that in Standard). The opponent only changes how far your rating moves.
  breakdown.push({ label: opts.won ? "Win" : "Loss", amount: (opts.won ? COINS.CPU_WIN : COINS.CPU_LOSS) * x });

  // Sweep bonus
  if (opts.won && opts.seriesResult === "4-0") {
    breakdown.push({ label: "Sweep", amount: COINS.SWEEP_BONUS * x });
  }

  // Game 7 win bonus
  if (opts.won && opts.seriesResult === "4-3") {
    breakdown.push({ label: "Game 7 Hero", amount: COINS.GAME7_WIN_BONUS * x });
  }

  const total = breakdown.reduce((sum, b) => sum + b.amount, 0);
  return { total, breakdown };
}

/** What a day's puzzle pays for its first try: like a game, a win's coins or a loss's, a draw between. */
export const puzzleCoins = (result: 1 | 0.5 | 0) =>
  result === 1 ? COINS.CPU_WIN : result === 0.5 ? COINS.PUZZLE_DRAW : COINS.CPU_LOSS;
