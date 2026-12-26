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
  /** Blacktop is three players and one game to 21: shorter and easier to win than a series. */
  BLACKTOP_MULTIPLIER: 0.75,
  /** Full GM is a 13-player roster with facilities: about twice the draft. */
  FULL_GM_MULTIPLIER: 2,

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
  REFERRAL_REWARD: 1000,
  REFERRAL_WELCOME: 500,
  MAX_PAID_REFERRALS: 10,
  REFERRAL_WINDOW_DAYS: 7,

  // Streaks
  STREAK_DAY: 25, // Per day of streak maintained
  POLL_VOTE: 100, // Voting on the home page's daily poll (signed in), once a day
  FEATURED_GM: 100, // Being yesterday's Featured GM (GM of the Day), paid once the day's closed
  GAUNTLET_LEVEL: 150, // Gauntlet: each level cleared (every 5 rounds won in a row, and every 5 Legend rounds after)
  PLAYOFF_RUN_TITLE: 300, // Playoff Run vs CPUs: on top of 100 a round won, for winning the title
  CINDERELLA_TITLE: 400, // Cinderella: on top of each round's game coins, for cutting down the nets
  SURVIVOR_MILESTONE: 150, // Survivor: every SURVIVOR_MILESTONE_ROUNDS series survived in a run
  SURVIVOR_MILESTONE_ROUNDS: 5,
  TAG_TEAM_WIN: 125, // Tag Team: each GM on the winning team
  TAG_TEAM_LOSS: 30, // ...and on the losing one

  // Cosmetic costs: one rule for every slot (src/domain/progression/lockerSlots tierOnePrice)
  JERSEY_COST: 250, // A Platinum jersey (JERSEY_COSTS)
  /** A jersey's tier I by its group in the locker (its best season's rating tier): every jersey in a group costs the same. */
  JERSEY_COSTS: { platinum: 250, diamond: 1000, galaxy: 2500 } as const,
  /** One of a team's two other kits (home, away or alt), bought once: every jersey of that team, in every era. */
  TEAM_KIT_PRICE: 1000,
  /** Each tier of a name color, I to V, by its kind (src/domain/progression/nameColors): a gentle ramp, the five
   *  together 10,000 for a solid, 25,000 for a team's and 100,000 for a Premium name. */
  NAME_PRICES: {
    solid: [1000, 1500, 2000, 2500, 3000],
    team: [2500, 3750, 5000, 6250, 7500],
    premium: [10000, 15000, 20000, 25000, 30000],
  } as const,
  /** Each tier of a ring, I to V, by its kind (src/domain/progression/ringStyles): the same gentle ramp as names. */
  RING_PRICES: {
    solid: [1000, 1500, 2000, 2500, 3000],
    team: [2500, 3750, 5000, 6250, 7500],
    premium: [10000, 15000, 20000, 25000, 30000],
  } as const,
  /** Each tier of a banner, I to V, by its kind (src/domain/progression/bannerStyles): the same gentle ramp. */
  BANNER_PRICES: {
    solid: [1000, 1500, 2000, 2500, 3000],
    team: [2500, 3750, 5000, 6250, 7500],
    premium: [10000, 15000, 20000, 25000, 30000],
  } as const,
  /** Tier I of a court by its tab: a solid color, a gradient within one color family (the locker's Colors), a
   *  team's. Premium is PREMIUM_PRICES; names, rings and banners are NAME_PRICES, RING_PRICES and BANNER_PRICES. */
  SHOP_PRICES: { solid: 500, gradient: 1000, team: 2500 } as const,
  /** Tier I of a style to build courts in (src/domain/progression/cosmeticMixes), bought once for every build in
   *  it; its tiers go up from there like any other cosmetic's. */
  MIX_PRICES: {
    court: { solid: 1000, fade: 1000, stripes: 1500, checker: 1500 },
  } as const,
  /** Most coins one player can earn per Eastern day from games, missions and streaks (hourly standings pay and
   *  board prizes aside: PRIZE_SOURCES). */
  DAILY_CAP: 10000,
  /** The locker's Premium courts (every special court): tier I to V, each
   *  upgrade paid on its own, and each one unlocked by a hard achievement first. Every one costs the same. */
  PREMIUM_PRICES: [10000, 15000, 25000, 50000, 100000] as const,
  /** Every other court's and jersey's tiers (src/domain/progression/cosmeticTiers): tier I's
   *  price times these, each upgrade paid on its own (500 -> 1,000, 2,000, 5,000, 10,000). */
  TIER_PRICE_STEPS: [1, 2, 4, 10, 20] as const,

  // Daily draft leaderboard (top 5 by power, wins only)
  // Big incentive to play dailies and compete for the top spot
  DAILY_1ST: 1000,
  DAILY_2ND: 500,
  DAILY_3RD: 200,
  DAILY_4TH: 100,
  DAILY_5TH: 50,

  // Weekly challenge leaderboard (top 5 by power, wins only)
  CHALLENGE_1ST: 5000,
  CHALLENGE_2ND: 2500,
  CHALLENGE_3RD: 1500,
  CHALLENGE_4TH: 750,
  CHALLENGE_5TH: 375,

  // Mode of the Week leaderboard (one ranked try each: wins, then margin, then power)
  MODE_WEEK_1ST: 10000,
  MODE_WEEK_2ND: 5000,
  MODE_WEEK_3RD: 3000,
  MODE_WEEK_4TH: 1500,
  MODE_WEEK_5TH: 750,

  // Franchise of the Month playoffs (the top 8 teams by score)
  FRANCHISE_CHAMPION: 50000,
  FRANCHISE_FINALIST: 25000,
  FRANCHISE_SEMIFINAL: 12500,
  FRANCHISE_QUARTERFINAL: 5000,
  /** Triple Digits: a Franchise team's first 100 power of a month (src/domain/modes/franchise CENTURY_POWER); the
   *  first time a GM ever gets there it's worth twice what winning the league is. */
  FRANCHISE_CENTURY: 10000,
  FRANCHISE_CENTURY_FIRST: 100000,
  /** An achievement, once, by its tier (src/content/achievementTiers.json; src/domain/progression/achievementTiers). */
  ACHIEVEMENT_BRONZE: 25,
  ACHIEVEMENT_SILVER: 100,
  ACHIEVEMENT_GOLD: 500,
  ACHIEVEMENT_PLATINUM: 2500,
} as const;

/** The ledger sources of board prizes (Daily Draft, Weekly Challenge, Mode of the Week, Franchise playoffs and its
 *  Triple Digits): not held to the daily cap, and not counted toward it. */
export const PRIZE_SOURCES = [
  "daily_place",
  "weekly_place",
  "mode_week_place",
  "franchise",
  "franchise_century",
] as const;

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

/**
 * What each place pays in a group game of `field` GMs (CPU seats count: they're
 * GMs to beat), 1st first: harder to win the bigger the field. A field of 2
 * pays like a 1v1 game; 8 pays 500 to 1st. Fields past 8 pay as 8.
 */
const GROUP_PRIZE_TABLE: Record<number, number[]> = {
  2: [100, 25],
  3: [175, 75, 25],
  4: [250, 125, 75, 50],
  5: [325, 175, 100, 75, 50],
  6: [400, 225, 150, 100, 75, 50],
  7: [450, 275, 175, 125, 75, 50, 50],
  8: [500, 300, 200, 150, 100, 75, 50, 50],
};

export function groupPrizes(field: number): number[] {
  const n = Math.min(8, Math.max(2, Math.floor(Number.isFinite(field) ? field : 2)));
  return GROUP_PRIZE_TABLE[n];
}

/** Coins for finishing `place` of `field` in a group game (The Cut, Sealed List, Read the Room, Playoff Run with friends). */
export function groupPlaceCoins(place: number, field: number): number {
  const prizes = groupPrizes(field);
  if (!Number.isInteger(place) || place < 1) return 0;
  return prizes[Math.min(place, prizes.length) - 1];
}

/** A group game's prizes as a board's prize list ("1st 500 · 2nd 300 · …"). */
export const groupPrizeLines = (field: number) =>
  groupPrizes(field).map((coins, i) => ({ label: ordinalPlace(i + 1), coins }));

/** Tag Team: each GM on the winning team, or the losing one. */
export const tagTeamCoins = (won: boolean) => (won ? COINS.TAG_TEAM_WIN : COINS.TAG_TEAM_LOSS);

const ordinalPlace = (n: number) => {
  const tens = n % 100;
  return `${n}${tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
};

/** Playoff Run vs CPUs (one saved game a run): 100 a round won, the title on top; a first-round exit pays a loss's 25. */
export function playoffRunCoins(roundsWon: number, champion: boolean): number {
  const won = Math.max(0, Math.floor(Number.isFinite(roundsWon) ? roundsWon : 0));
  return Math.max(COINS.CPU_LOSS, won * COINS.CPU_WIN + (champion ? COINS.PLAYOFF_RUN_TITLE : 0));
}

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

/** How a mode's game coins compare with the base (100 a win, 25 a loss), by games.mode or match mode. */
export function modeCoinScale(mode: string | null | undefined): number {
  if (mode === "cpu" || mode === "standard") return COINS.STANDARD_MULTIPLIER;
  if (mode === "blacktop") return COINS.BLACKTOP_MULTIPLIER;
  if (mode === "full-gm") return COINS.FULL_GM_MULTIPLIER;
  return 1;
}

/** Coins round to fives. */
const fives = (x: number) => Math.round(x / 5) * 5;

/** Calculate coins earned from a single game result. */
export function gameCoins(opts: {
  won: boolean;
  isPvp: boolean;
  seriesResult: string; // e.g. "4-0", "4-3"
  /** The game's mode (games.mode, or a match's mode): Standard ("cpu", "standard") pays double, Blacktop
   *  three quarters, Full GM double; every other mode the base. */
  mode?: string | null;
  /** Kept for callers; coins no longer depend on the CPU level (your rating does). */
  difficulty?: string;
}): { total: number; breakdown: { label: string; amount: number }[] } {
  const breakdown: { label: string; amount: number }[] = [];
  const x = modeCoinScale(opts.mode);
  // The same for every opponent, a CPU at any level or a person: 100 a win,
  // 25 a loss, scaled by the mode. The opponent only changes how far your rating moves.
  breakdown.push({ label: opts.won ? "Win" : "Loss", amount: fives((opts.won ? COINS.CPU_WIN : COINS.CPU_LOSS) * x) });

  // Sweep bonus
  if (opts.won && opts.seriesResult === "4-0") {
    breakdown.push({ label: "Sweep", amount: fives(COINS.SWEEP_BONUS * x) });
  }

  // Game 7 win bonus
  if (opts.won && opts.seriesResult === "4-3") {
    breakdown.push({ label: "Game 7 Hero", amount: fives(COINS.GAME7_WIN_BONUS * x) });
  }

  const total = breakdown.reduce((sum, b) => sum + b.amount, 0);
  return { total, breakdown };
}

/** What a day's puzzle pays for its first try: like a game, a win's coins or a loss's, a draw between. */
export const puzzleCoins = (result: 1 | 0.5 | 0) =>
  result === 1 ? COINS.CPU_WIN : result === 0.5 ? COINS.PUZZLE_DRAW : COINS.CPU_LOSS;
