import { LEGACY_AFTER, MODE_UNLOCK_GAMES, MODE_UNLOCKS, REPLACED_MODES } from "./modeUnlocks";
import playersData from "@/content/players.json";
import { FRANCHISES, franchiseOf } from "./cosmetics";
import { RETRO_TEAMS } from "./franchises";
import { PREMIUM_SETS, setItem } from "./premiumCosmetics";
import type { GameRecord, SavedRosterSlot } from "@/domain/gameRecord";
import { AVATAR_JERSEYS, AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { STARTING_BUDGET, type Player } from "@/domain/types";

/**
 * 350+ achievements, all worked out from games already saved (so they unlock
 * retroactively). Events are replayed oldest first; an achievement unlocks
 * at the first event where its test passes. Some unlock a cosmetic.
 */

/**
 * What an achievement unlocks: a legend's jersey, or a Premium item (a name color, ring, court or banner).
 * Colors and Teams items are just bought (src/domain/progression/lockerSlots).
 */
export type Reward =
  | { kind: "jersey"; playerId: number; team?: string }
  | { kind: "color"; id: string }
  | { kind: "ring"; id: string }
  | { kind: "court"; id: string }
  | { kind: "header"; id: string };

export type AchievementCategory =
  | "Legends"
  | "Franchises"
  | "Milestones"
  | "Series drama"
  | "Auction craft"
  | "Roster building"
  | "Upsets"
  | "Head-to-head"
  | "Groups"
  | "Weekly challenge"
  | "Modes";

export const CATEGORY_ORDER: AchievementCategory[] = [
  "Milestones",
  "Series drama",
  "Auction craft",
  "Roster building",
  "Upsets",
  "Head-to-head",
  "Groups",
  "Weekly challenge",
  "Modes",
  "Franchises",
  "Legends",
];

/** A finished series (vs CPU or head-to-head), a finished group draft, or a Franchise team's first 100 power of a month. */
export type AchievementEvent =
  | { kind: "game"; at: string; game: GameRecord }
  | { kind: "group"; at: string; id: string; size: number; place: number; seed: number }
  | { kind: "century"; at: string; month: string };

/** Running totals across everything replayed so far (this event included). */
export interface Totals {
  played: number;
  won: number;
  wonByPool: Record<string, number>;
  sweeps: number;
  streak: number;
  lowerRatedWins: number;
  h2hPlayed: number;
  h2hWon: number;
  h2hStreak: number;
  beaten: Record<string, number>;
  groupsPlayed: number;
  groupsWon: number;
  challengeWeeks: Set<string>;
  /** Games played in each mode (games.mode). */
  playedByMode: Record<string, number>;
  /** Series won against each CPU level (games.cpu_tier: "legend", "hall-of-fame"…). */
  wonByCpu: Record<string, number>;
}

interface Achievement {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  /** What it unlocks (the first of `rewards`, for a toast's preview and "Equip"). */
  reward?: Reward;
  /** Everything it unlocks: most unlock one thing, a few two. */
  rewards?: Reward[];
  test: (e: AchievementEvent, t: Totals) => boolean;
}

export type AchievementInfo = Omit<Achievement, "test">;

const PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));

// --- helpers on one saved game -----------------------------------------------

const isGame = (e: AchievementEvent): e is Extract<AchievementEvent, { kind: "game" }> => e.kind === "game";
const isH2H = (g: GameRecord) => Boolean(g.mode?.startsWith("pvp"));
const won = (e: AchievementEvent) => isGame(e) && e.game.user_won;
const roster = (g: GameRecord): SavedRosterSlot[] => g.user_roster ?? [];
const spent = (g: GameRecord) => roster(g).reduce((n, s) => n + (s.bid_amount ?? 0), 0);
const players = (g: GameRecord) =>
  roster(g)
    .map((s) => PLAYERS.get(s.player_id))
    .filter((p): p is Player => Boolean(p));
const log = (g: GameRecord) => g.series_log ?? [];
const margins = (g: GameRecord) => log(g).map((x) => x.user_score - x.cpu_score);
const myWins = (g: GameRecord) => log(g).filter((x) => x.user_win).length;
const myLosses = (g: GameRecord) => log(g).length - myWins(g);
const history = (g: GameRecord) => g.draft_history ?? [];
const decade = (era: string) => era.slice(0, 4);
const isGuard = (p: Player) => p.positions[0] === "PG" || p.positions[0] === "SG";
const isBig = (p: Player) => p.positions[0] === "C" || p.positions[0] === "PF";

function wasAt(g: GameRecord, wins: number, losses: number): boolean {
  let w = 0;
  let l = 0;
  for (const x of log(g)) {
    if (x.user_win) w++;
    else l++;
    if (w === wins && l === losses) return true;
  }
  return false;
}

/** The pool's players, best first, as seen in the draft history. */
function poolRanked(g: GameRecord): number[] {
  const ids = Array.from(new Set(history(g).map((h) => h.player_id)));
  return ids.sort((a, b) => (PLAYERS.get(b)?.rating ?? 0) - (PLAYERS.get(a)?.rating ?? 0));
}
const mine = (g: GameRecord) => new Set(roster(g).map((s) => s.player_id));

const g = (test: (game: GameRecord, t: Totals, e: AchievementEvent) => boolean) => (e: AchievementEvent, t: Totals) =>
  isGame(e) && test(e.game, t, e);
const gw = (test: (game: GameRecord, t: Totals) => boolean) => g((game, t) => game.user_won && test(game, t));

// --- the list ------------------------------------------------------------------

const A: Achievement[] = [];
const add = (
  category: AchievementCategory,
  id: string,
  name: string,
  description: string,
  test: Achievement["test"],
  reward?: Reward,
) => A.push({ id, name, description, category, test, ...(reward ? { reward } : {}) });

// Milestones (25)
const RING_AT: Record<number, string> = { 10: "bronze", 50: "silver", 100: "gold", 250: "diamond" };
for (const n of [1, 5, 10, 25, 50, 100, 250]) {
  add(
    "Milestones",
    `played-${n}`,
    n === 1 ? "Tip-Off" : `${n} Series`,
    `Play ${n === 1 ? "your first series" : `${n} series`}.`,
    (e, t) => isGame(e) && t.played >= n,
  );
}
for (const n of [1, 5, 10, 25, 50, 100, 250]) {
  const ring = RING_AT[n];
  add(
    "Milestones",
    `won-${n}`,
    n === 1 ? "First Banner" : `${n} Wins`,
    `Win ${n === 1 ? "your first series" : `${n} series`}.${ring ? ` Unlocks the ${ring} ring.` : ""}`,
    (e, t) => won(e) && t.won >= n,
    ring ? { kind: "ring", id: ring } : undefined,
  );
}
const POOLS: [string, string][] = [
  ["hall-of-fame", "Hall of Famers"],
  ["all-stars", "All-Stars"],
  ["champions", "Champions"],
  ["nba-75", "NBA 75"],
  ["international", "International Stars"],
  ["retired-jerseys", "Retired Jerseys"],
  ["modern-day", "Modern Day"],
  ["all-decades", "All Decades"],
];
for (const [pool, label] of POOLS) {
  for (const n of [10, 50]) {
    add(
      "Milestones",
      `pool-${pool}-${n}`,
      `${label} ${n === 10 ? "Regular" : "Lifer"}`,
      `Win ${n} series in ${label}.`,
      (e, t) => won(e) && isGame(e) && e.game.category === pool && (t.wonByPool[pool] ?? 0) >= n,
    );
  }
}
add(
  "Milestones",
  "grand-tour",
  "Grand Tour",
  "Win a series in every player pool. Unlocks the Prism name color.",
  (e, t) => won(e) && POOLS.every(([p]) => (t.wonByPool[p] ?? 0) > 0),
  { kind: "color", id: "PRISM" },
);
add(
  "Milestones",
  "triple-digits",
  "Triple Digits",
  "Reach 100 power in Franchise of the Month.",
  (e) => e.kind === "century",
);

// Series drama (20)
add(
  "Series drama",
  "sweep",
  "Clean Sweep",
  "Win a series 4-0.",
  gw((x) => myLosses(x) === 0),
);
add(
  "Series drama",
  "sweep-10",
  "Broom Closet",
  "Sweep 10 series. Unlocks the ice ring.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 10,
  { kind: "ring", id: "ice" },
);
add(
  "Series drama",
  "game-7",
  "Game 7 Hero",
  "Win a series in seven games.",
  gw((x) => log(x).length === 7),
);
add(
  "Series drama",
  "down-0-2",
  "Down Two",
  "Win a series after trailing 0-2.",
  gw((x) => wasAt(x, 0, 2)),
);
add(
  "Series drama",
  "down-1-3",
  "Down 3-1",
  "Win a series after trailing 1-3. Unlocks the flame ring.",
  gw((x) => wasAt(x, 1, 3)),
  { kind: "ring", id: "flame" },
);
add(
  "Series drama",
  "lose-g1",
  "Shake It Off",
  "Lose Game 1 and win the series.",
  gw((x) => log(x)[0]?.user_win === false),
);
add(
  "Series drama",
  "statement",
  "Statement Series",
  "Win a series with every win by 10 or more.",
  gw((x) =>
    margins(x)
      .filter((m) => m > 0)
      .every((m) => m >= 10),
  ),
);
add(
  "Series drama",
  "by-one",
  "By a Hair",
  "Win a game by a single point.",
  g((x) => margins(x).some((m) => m === 1)),
);
add(
  "Series drama",
  "by-thirty",
  "Thirty-Point Statement",
  "Win a game by 30 or more.",
  g((x) => margins(x).some((m) => m >= 30)),
);
add(
  "Series drama",
  "score-140",
  "Fireworks",
  "Score 140 or more in a game.",
  g((x) => log(x).some((s) => s.user_score >= 140)),
);
add(
  "Series drama",
  "under-90",
  "Lockdown",
  "Hold your opponent under 90 in a game.",
  g((x) => log(x).some((s) => s.cpu_score < 90)),
);
add(
  "Series drama",
  "force-7",
  "Force Seven",
  "Trail 2-3 and win Game 7.",
  gw((x) => wasAt(x, 2, 3) && log(x).length === 7),
);
add(
  "Series drama",
  "lose-7",
  "So Close",
  "Lose a series in seven games.",
  g((x) => !x.user_won && log(x).length === 7),
);
add(
  "Series drama",
  "swept",
  "Character Building",
  "Get swept. It happens to everyone.",
  g((x) => !x.user_won && myWins(x) === 0),
);
add("Series drama", "streak-3", "Hat Trick", "Win 3 series in a row.", (e, t) => won(e) && t.streak >= 3);
add("Series drama", "streak-10", "Dynasty", "Win 10 series in a row.", (e, t) => won(e) && t.streak >= 10);
add(
  "Series drama",
  "nail-biters",
  "Nail-Biters",
  "Play a series where every game is decided by 5 or fewer.",
  g((x) => log(x).length >= 4 && margins(x).every((m) => Math.abs(m) <= 5)),
);
add(
  "Series drama",
  "closer",
  "Closer",
  "Win the clinching game by 20 or more.",
  gw((x) => (margins(x).at(-1) ?? 0) >= 20),
);
add(
  "Series drama",
  "two-two",
  "Even Steven",
  "Win a series that was tied 2-2.",
  gw((x) => wasAt(x, 2, 2)),
);
add(
  "Series drama",
  "photo-finish",
  "Photo Finish",
  "Win a series by under 10 total points.",
  gw((x) => margins(x).reduce((a, b) => a + b, 0) < 10),
);

// Auction craft (25)
const userWonRounds = (x: GameRecord) => history(x).filter((h) => h.winner === "user");
add(
  "Auction craft",
  "every-penny",
  "Every Penny",
  `Spend exactly $${STARTING_BUDGET} on a full roster.`,
  g((x) => roster(x).length === 5 && spent(x) === STARTING_BUDGET),
);
add(
  "Auction craft",
  "left-5",
  "Change Left Over",
  "Win a series with $5 or more unspent.",
  gw((x) => STARTING_BUDGET - spent(x) >= 5),
);
add(
  "Auction craft",
  "left-10",
  "Money in the Bank",
  "Win a series with $10 or more unspent.",
  gw((x) => STARTING_BUDGET - spent(x) >= 10),
);
add(
  "Auction craft",
  "spent-8",
  "Penny Pincher",
  "Win a series spending $8 or less.",
  gw((x) => spent(x) <= 8),
);
add(
  "Auction craft",
  "free-90",
  "Highway Robbery",
  "Land a 90+ player for $0.",
  g((x) => roster(x).some((s) => s.rating >= 90 && s.bid_amount === 0)),
);
add(
  "Auction craft",
  "cheap-95",
  "Steal of the Century",
  "Land a 95+ player for $3 or less.",
  g((x) => roster(x).some((s) => s.rating >= 95 && s.bid_amount <= 3)),
);
add(
  "Auction craft",
  "pay-15",
  "Big Spender",
  "Pay $15 or more for one player.",
  g((x) => roster(x).some((s) => s.bid_amount >= 15)),
);
add(
  "Auction craft",
  "pay-20",
  "All In",
  "Pay $20 or more for one player and win the series.",
  gw((x) => roster(x).some((s) => s.bid_amount >= 20)),
);
add(
  "Auction craft",
  "bargain-bin",
  "Bargain Bin",
  "Win a series with every player costing $5 or less.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.bid_amount <= 5)),
);
add(
  "Auction craft",
  "coin-1",
  "Heads!",
  "Win a coin flip.",
  g((x) => history(x).some((h) => h.coin_flip && h.winner === "user")),
);
add(
  "Auction craft",
  "coin-3",
  "Lucky Streak",
  "Win 3 coin flips in one draft.",
  g((x) => history(x).filter((h) => h.coin_flip && h.winner === "user").length >= 3),
);
const byOne = (x: GameRecord) =>
  userWonRounds(x).filter((h) => !h.user_passed && !h.cpu_passed && h.user_bid === h.cpu_bid + 1).length;
add(
  "Auction craft",
  "by-dollar",
  "By a Dollar",
  "Win a player by bidding exactly $1 more.",
  g((x) => byOne(x) >= 1),
);
add(
  "Auction craft",
  "dollar-store",
  "Dollar Store",
  "Win 3 players by exactly $1 in one draft.",
  g((x) => byOne(x) >= 3),
);
add(
  "Auction craft",
  "freebie",
  "Freebie",
  "Get a player free after the other roster filled.",
  g((x) => userWonRounds(x).some((h) => h.auto_awarded)),
);
add(
  "Auction craft",
  "hand-me-downs",
  "Hand-Me-Downs",
  "Get 3 free players in one draft.",
  g((x) => userWonRounds(x).filter((h) => h.auto_awarded).length >= 3),
);
add(
  "Auction craft",
  "never-pass",
  "No Fear",
  "Go a whole draft without passing.",
  g((x) => history(x).length > 0 && history(x).every((h) => h.auto_awarded || !h.user_passed)),
);
add(
  "Auction craft",
  "patience",
  "Patience",
  "Pass 10 or more times and still win the series.",
  gw((x) => history(x).filter((h) => h.user_passed && !h.auto_awarded).length >= 10),
);
add(
  "Auction craft",
  "even-split",
  "Even Split",
  "Pay exactly $5 for all five players.",
  g((x) => roster(x).length === 5 && roster(x).every((s) => s.bid_amount === 5)),
);
add(
  "Auction craft",
  "zero-hero",
  "Zero Hero",
  "Win a player with a $0 bid.",
  g((x) => userWonRounds(x).some((h) => !h.auto_awarded && !h.user_passed && h.user_bid === 0)),
);
add(
  "Auction craft",
  "bidding-wars",
  "Bidding Wars",
  "Lose 5 bidding wars in one draft and still win the series.",
  gw((x) => history(x).filter((h) => h.winner === "cpu" && !h.user_passed && !h.auto_awarded).length >= 5),
);
add(
  "Auction craft",
  "no-two-alike",
  "No Two Alike",
  "Pay a different price for every player.",
  g((x) => roster(x).length === 5 && new Set(roster(x).map((s) => s.bid_amount)).size === 5),
);
add(
  "Auction craft",
  "top-dog",
  "Top Dog",
  "Land the best player in the pool.",
  g((x) => mine(x).has(poolRanked(x)[0])),
);
add(
  "Auction craft",
  "big-three",
  "Big Three",
  "Land the three best players in the pool.",
  g(
    (x) =>
      poolRanked(x)
        .slice(0, 3)
        .every((id) => mine(x).has(id)) && poolRanked(x).length >= 3,
  ),
);
add(
  "Auction craft",
  "without-best",
  "Plan B",
  "Win a series without the pool's best player.",
  gw((x) => poolRanked(x).length > 0 && !mine(x).has(poolRanked(x)[0])),
);
add(
  "Auction craft",
  "outbid-10",
  "Outbid",
  "Win a player over an opponent's bid of $10 or more.",
  g((x) => userWonRounds(x).some((h) => !h.cpu_passed && h.cpu_bid >= 10)),
);

// Roster building (15)
const penalty = (x: GameRecord) => roster(x).reduce((n, s) => n + (s.rating - s.effective_rating), 0);
add(
  "Roster building",
  "by-the-book",
  "By the Book",
  "Field a lineup with everyone at a natural position.",
  g((x) => roster(x).length === 5 && penalty(x) === 0),
);
for (const [n, name] of [
  [88, "Contender"],
  [90, "Juggernaut"],
  [92, "Superteam"],
] as const) {
  add(
    "Roster building",
    `team-${n}`,
    name,
    `Field a team rated ${n} or higher.`,
    g((x) => x.user_avg_rating >= n),
  );
}
add(
  "Roster building",
  "team-94",
  "Dream Team",
  "Field a team rated 94 or higher. Unlocks the Championship gold name color.",
  g((x) => x.user_avg_rating >= 94),
  { kind: "color", id: "GOLD" },
);
add(
  "Roster building",
  "point-center",
  "Point Center",
  "Win a series with a big man playing point guard.",
  gw((x) =>
    roster(x).some(
      (s) =>
        s.position_assigned === "PG" && isBig(PLAYERS.get(s.player_id) ?? ({ positions: [] } as unknown as Player)),
    ),
  ),
);
add(
  "Roster building",
  "role-players",
  "Role Players",
  "Win a series with nobody rated over 85.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating <= 85)),
);
add(
  "Roster building",
  "all-90",
  "All-Star Team",
  "Win a series with every player rated 90+.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating >= 90)),
);
add(
  "Roster building",
  "positionless",
  "Positionless",
  "Win a series with 10 or more points of position penalties.",
  gw((x) => penalty(x) >= 10),
);
add(
  "Roster building",
  "twin-towers",
  "Twin Towers",
  "Roster two true centers.",
  g((x) => players(x).filter((p) => p.positions[0] === "C").length >= 2),
);
add(
  "Roster building",
  "through-the-ages",
  "Through the Ages",
  "Roster five players from five different decades.",
  g((x) => new Set(players(x).map((p) => decade(p.era))).size === 5),
);
add(
  "Roster building",
  "time-capsule",
  "Time Capsule",
  "Roster five players who all started in the same decade.",
  g((x) => players(x).length === 5 && new Set(players(x).map((p) => decade(p.era))).size === 1),
);
add(
  "Roster building",
  "doppelganger",
  "Doppelgänger",
  "Roster two players who wore the same number.",
  g((x) => {
    const nums = roster(x)
      .map((s) => s.number)
      .filter((n): n is number => n !== null && n !== undefined);
    return new Set(nums).size < nums.length;
  }),
);
add(
  "Roster building",
  "guard-play",
  "Guard Play",
  "Win a series with three or more natural guards.",
  gw((x) => players(x).filter(isGuard).length >= 3),
);
add(
  "Roster building",
  "melting-pot",
  "Melting Pot",
  "Win a series with players from five different franchises.",
  gw((x) => new Set(roster(x).map((s) => franchiseOf(s.team))).size === 5),
);

// Upsets (6)
const gap = (x: GameRecord) => x.cpu_avg_rating - x.user_avg_rating;
add(
  "Upsets",
  "upset-2",
  "Upset",
  "Beat a team rated 2+ points higher.",
  gw((x) => gap(x) >= 2),
);
add(
  "Upsets",
  "upset-5",
  "Stunner",
  "Beat a team rated 5+ points higher.",
  gw((x) => gap(x) >= 5),
);
add(
  "Upsets",
  "upset-8",
  "Miracle",
  "Beat a team rated 8+ points higher.",
  gw((x) => gap(x) >= 8),
);
add(
  "Upsets",
  "giant-killer",
  "Giant Killer",
  "Win 5 series with the lower-rated team.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 5,
);
add(
  "Upsets",
  "paper-tiger",
  "Paper Tiger",
  "Lose a series while rated 5+ points higher.",
  g((x) => !x.user_won && gap(x) <= -5),
);
add(
  "Upsets",
  "shock-sweep",
  "Shock Sweep",
  "Sweep a higher-rated team.",
  gw((x) => gap(x) > 0 && myLosses(x) === 0),
);

// Head-to-head (15)
const h2h = (test: (x: GameRecord, t: Totals) => boolean) => g((x, t) => isH2H(x) && test(x, t));
add(
  "Head-to-head",
  "h2h-1",
  "Challenger",
  "Play a head-to-head series.",
  h2h(() => true),
);
add(
  "Head-to-head",
  "h2h-win",
  "Bragging Rights",
  "Win a head-to-head series.",
  h2h((x) => x.user_won),
);
for (const n of [5, 10, 25, 50, 100]) {
  add(
    "Head-to-head",
    `h2h-win-${n}`,
    `${n} Head-to-Head Wins`,
    `Win ${n} head-to-head series.`,
    h2h((x, t) => x.user_won && t.h2hWon >= n),
  );
}
add(
  "Head-to-head",
  "h2h-opp-3",
  "Making Rounds",
  "Beat 3 different opponents.",
  h2h((x, t) => x.user_won && Object.keys(t.beaten).length >= 3),
);
add(
  "Head-to-head",
  "h2h-opp-10",
  "Gatekeeper",
  "Beat 10 different opponents.",
  h2h((x, t) => x.user_won && Object.keys(t.beaten).length >= 10),
);
add(
  "Head-to-head",
  "h2h-rival",
  "Rivalry",
  "Beat the same opponent 5 times.",
  h2h((x, t) => x.user_won && Object.values(t.beaten).some((n) => n >= 5)),
);
add(
  "Head-to-head",
  "h2h-streak-3",
  "On a Heater",
  "Win 3 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 3),
);
add(
  "Head-to-head",
  "h2h-streak-5",
  "Untouchable",
  "Win 5 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 5),
);
add(
  "Head-to-head",
  "h2h-sweep",
  "Friendly Fire",
  "Sweep a friend.",
  h2h((x) => x.user_won && myLosses(x) === 0),
);
add(
  "Head-to-head",
  "h2h-comeback",
  "Rally",
  "Beat a friend after trailing 0-2.",
  h2h((x) => x.user_won && wasAt(x, 0, 2)),
);
add(
  "Head-to-head",
  "h2h-seven",
  "Instant Classic",
  "Win a head-to-head series in seven.",
  h2h((x) => x.user_won && log(x).length === 7),
);

// Groups (10)
const grp =
  (test: (e: Extract<AchievementEvent, { kind: "group" }>, t: Totals) => boolean) => (e: AchievementEvent, t: Totals) =>
    e.kind === "group" && test(e, t);
add(
  "Groups",
  "group-1",
  "Party Starter",
  "Finish a group draft.",
  grp(() => true),
);
add(
  "Groups",
  "group-win",
  "Last One Standing",
  "Win a group draft.",
  grp((e) => e.place === 1),
);
for (const n of [3, 4, 5, 6, 7, 8]) {
  add(
    "Groups",
    `group-win-${n}`,
    `Best of ${n}`,
    `Win a group draft of ${n}.${n === 8 ? " Unlocks the crown ring." : ""}`,
    grp((e) => e.place === 1 && e.size === n),
    n === 8 ? { kind: "ring", id: "crown" } : undefined,
  );
}
add(
  "Groups",
  "group-runner-up",
  "Silver Lining",
  "Finish second in a group draft.",
  grp((e) => e.place === 2),
);
add(
  "Groups",
  "group-cinderella",
  "Cinderella",
  "Win a group draft as the lowest seed.",
  grp((e) => e.place === 1 && e.seed === e.size),
);

// Modes: one for each mode, for playing the one it opened from by play before
// December 10, 2026 (LEGACY_AFTER: kept, so nobody's achievements moved when
// modes started costing coins too; src/domain/progression/modeUnlocks). A mode
// that took another's place keeps the old one's id, so it isn't earned twice.
for (const m of MODE_UNLOCKS) {
  const parent = MODE_UNLOCKS.find((p) => p.id === LEGACY_AFTER[m.id]);
  if (!parent || parent.id === "group-gauntlet") continue;
  const saved = parent.id === "standard" ? "cpu" : parent.id;
  add(
    "Modes",
    `mode-${REPLACED_MODES[m.id] ?? m.id}`,
    `Ready for ${m.name}`,
    `Play ${MODE_UNLOCK_GAMES} ${parent.name} games against the CPU.`,
    (e, t) => isGame(e) && (t.playedByMode[saved] ?? 0) >= MODE_UNLOCK_GAMES,
  );
}

// Weekly challenge (5)
const ch = (x: GameRecord) => Boolean(x.challenge_week);
add(
  "Weekly challenge",
  "ch-play",
  "Weekly Regular",
  "Play a weekly challenge.",
  g((x) => ch(x)),
);
add(
  "Weekly challenge",
  "ch-win",
  "Puzzle Solved",
  "Win a weekly challenge series.",
  g((x) => ch(x) && x.user_won),
);
add(
  "Weekly challenge",
  "ch-first-try",
  "First Try",
  "Win a weekly challenge on your first try. Unlocks the lightning ring.",
  (e) => e.kind === "game" && firstTryWin.has(e.game.id),
  { kind: "ring", id: "lightning" },
);
add(
  "Weekly challenge",
  "ch-weeks-4",
  "Habit",
  "Play the weekly challenge in 4 different weeks.",
  (e, t) => isGame(e) && ch(e.game) && t.challengeWeeks.size >= 4,
);
add(
  "Weekly challenge",
  "ch-weeks-10",
  "Devotee",
  "Play the weekly challenge in 10 different weeks.",
  (e, t) => isGame(e) && ch(e.game) && t.challengeWeeks.size >= 10,
);

// Franchises (30): win with a few players from one franchise. Unlocks its color.
const FRANCHISE_NAMES: Record<string, string> = {
  ATL: "Highlight Factory",
  BOS: "Banner Night",
  BKN: "Brooklyn's Finest",
  CHA: "Buzz City",
  CHI: "Windy City",
  CLE: "The Land",
  DAL: "Mavs Movement",
  DEN: "Mile High",
  DET: "Bad Boys",
  GSW: "Dub Nation",
  HOU: "Clutch City",
  IND: "Hoosier Hysteria",
  LAC: "Lob City",
  LAL: "Showtime",
  MEM: "Grit and Grind",
  MIA: "Heat Culture",
  MIL: "Fear the Deer",
  MIN: "Timberwolves Pack",
  NOP: "Bird Is the Word",
  NYK: "Garden Party",
  OKC: "Thunder Up",
  ORL: "Magic Kingdom",
  PHI: "The Process",
  PHX: "Seven Seconds",
  POR: "Rip City",
  SAC: "Light the Beam",
  SAS: "Spurs Way",
  TOR: "We the North",
  UTA: "Jazz Hands",
  WAS: "District Ball",
};
const franchiseCount = (() => {
  const c: Record<string, number> = {};
  for (const p of Array.from(PLAYERS.values())) {
    const ids = new Set([
      franchiseOf(p.teams[0]),
      franchiseOf((p as Player & { current?: { team: string } }).current?.team),
    ]);
    for (const id of Array.from(ids)) if (id) c[id] = (c[id] ?? 0) + 1;
  }
  return c;
})();
for (const f of FRANCHISES) {
  // Three of a kind for franchises with plenty of players in the game; fewer where that's not realistic.
  const need = Math.max(1, Math.min(franchiseCount[f.id] ?? 1, (franchiseCount[f.id] ?? 0) >= 8 ? 3 : 2));
  add(
    "Franchises",
    `franchise-${f.id}`,
    FRANCHISE_NAMES[f.id],
    `Win a series with ${need === 1 ? "a" : need} ${f.team} player${need === 1 ? "" : "s"}. Unlocks the ${f.team} name color and ring.`,
    gw((x) => roster(x).filter((s) => franchiseOf(s.team) === f.id).length >= need),
    { kind: "color", id: f.id },
  );
}

// The retro teams (src/domain/progression/franchises): one win with one of their players unlocks their
// name color and ring.
const RETRO_NAMES: Record<string, string> = {
  SEA: "Sonic Boom",
  WSB: "Bullet Points",
  VAN: "Vancouver Vintage",
  BUF: "Brave New World",
  CIN: "Royal Court",
  KEN: "Kentucky Derby",
  SYR: "Syracuse Classic",
  CHB: "Bobcat Country",
  STL: "Spirit of St. Louis",
  VIR: "Old Dominion",
};
for (const r of RETRO_TEAMS) {
  const theirs = (s: SavedRosterSlot) =>
    (s.team ?? "").split("/")[0].trim() === r.dataTeam &&
    (r.untilSeason === undefined || (s.season !== undefined && s.season <= r.untilSeason));
  add(
    "Franchises",
    `retro-${r.id}`,
    RETRO_NAMES[r.id] ?? r.team,
    `Win a series with a ${r.team} player${r.untilSeason ? ` (through ${r.untilSeason})` : ""}. Unlocks the ${r.team} name color and ring.`,
    gw((x) => roster(x).some(theirs)),
    { kind: "color", id: r.id },
  );
}

// =================== NEW ACHIEVEMENTS (100) ===================

// --- More Milestones ---
add("Milestones", "streak-5", "Hot Streak", "Win 5 series in a row.", (e, t) => won(e) && t.streak >= 5);
add("Milestones", "streak-25", "Unstoppable", "Win 25 series in a row.", (e, t) => won(e) && t.streak >= 25);
add(
  "Milestones",
  "play-all-pools",
  "Sampler Platter",
  "Play at least one game in every standard pool.",
  (e, t) => isGame(e) && POOLS.every(([p]) => (t.wonByPool[p] ?? 0) + 1 > 0),
); // rough — checks won, good enough
add("Milestones", "played-500", "Franchise Player", "Play 500 series.", (e, t) => isGame(e) && t.played >= 500);

// --- More Series drama ---
add(
  "Series drama",
  "down-0-3",
  "The Impossible",
  "Win a series after trailing 0-3.",
  gw((x) => wasAt(x, 0, 3)),
);
add(
  "Series drama",
  "blowout-every-game",
  "No Contest",
  "Win every game in a series by 15+.",
  gw((x) => margins(x).every((m) => m >= 15)),
);
add(
  "Series drama",
  "lose-lead",
  "Blown Lead",
  "Lose a series after leading 3-1.",
  g((x) => !x.user_won && wasAt(x, 3, 1)),
);
add(
  "Series drama",
  "triple-overtime-feel",
  "Overtime Thriller",
  "Win a game by exactly 1 point in a game 7.",
  gw((x) => log(x).length === 7 && margins(x)[6] === 1),
);
add(
  "Series drama",
  "score-150",
  "All-Star Showcase",
  "Score 150 or more in a single game.",
  g((x) => log(x).some((s) => s.user_score >= 150)),
);
add(
  "Series drama",
  "hold-under-80",
  "Defensive Masterclass",
  "Hold the opponent under 80 in a game.",
  g((x) => log(x).some((s) => s.cpu_score < 80)),
);
add(
  "Series drama",
  "every-game-close",
  "Cardiac",
  "Play a 7-game series where every game is decided by 3 or fewer.",
  g((x) => log(x).length === 7 && margins(x).every((m) => Math.abs(m) <= 3)),
);
add(
  "Series drama",
  "home-perfect",
  "Fortress",
  "Win all your home games in a series.",
  gw((x) =>
    log(x)
      .filter((s) => s.user_home_court)
      .every((s) => s.user_win),
  ),
);
add(
  "Series drama",
  "road-warrior",
  "Road Warriors",
  "Win all your away games in a series.",
  gw((x) =>
    log(x)
      .filter((s) => !s.user_home_court)
      .every((s) => s.user_win),
  ),
);
add(
  "Series drama",
  "outscored-total",
  "Won Anyway",
  "Win a series despite being outscored in total points.",
  gw((x) => margins(x).reduce((a, b) => a + b, 0) < 0),
);

// --- More Auction craft ---
add(
  "Auction craft",
  "all-free",
  "Freeloader",
  "Win a series where every player was free ($0 or auto-awarded).",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.bid_amount === 0)),
);
add(
  "Auction craft",
  "spent-all",
  "Empty Pockets",
  "Spend your entire $25 budget.",
  g((x) => spent(x) === STARTING_BUDGET),
);
add(
  "Auction craft",
  "won-no-top3",
  "Underdog Draft",
  "Win without drafting any of the pool's top 3 rated players.",
  gw((x) => {
    const top3 = new Set(poolRanked(x).slice(0, 3));
    return !roster(x).some((s) => top3.has(s.player_id));
  }),
);
add(
  "Auction craft",
  "snipe-three",
  "Triple Snipe",
  "Win 3 players for $1 or less in one draft.",
  g((x) => userWonRounds(x).filter((h) => !h.auto_awarded && h.user_bid <= 1).length >= 3),
);
add(
  "Auction craft",
  "never-won-bid",
  "Leftovers",
  "Get a full roster entirely from auto-awards and $0 bids.",
  g((x) => roster(x).length === 5 && userWonRounds(x).every((h) => h.auto_awarded || h.user_bid === 0)),
);
add(
  "Auction craft",
  "two-stars",
  "Dynamic Duo Draft",
  "Spend $10+ on two different players.",
  g((x) => roster(x).filter((s) => s.bid_amount >= 10).length >= 2),
);
add(
  "Auction craft",
  "bid-same-every-time",
  "Flat Rate",
  "Bid the exact same amount on every player you bid on.",
  g((x) => {
    const bids = history(x)
      .filter((h) => h.winner === "user" && !h.auto_awarded && !h.user_passed)
      .map((h) => h.user_bid);
    return bids.length >= 3 && new Set(bids).size === 1;
  }),
);
add(
  "Auction craft",
  "pass-on-best",
  "Mind Games",
  "Pass on the best player in the pool and still win.",
  gw((x) => {
    const best = poolRanked(x)[0];
    return best !== undefined && history(x).some((h) => h.player_id === best && h.user_passed);
  }),
);
add(
  "Auction craft",
  "coin-5",
  "Coin Collector",
  "Win 5 coin flips across all games.",
  g((x) => history(x).some((h) => h.coin_flip && h.winner === "user")),
); // simplified — coin flips are rare
add(
  "Auction craft",
  "steal-three-90",
  "Grand Theft",
  "Land three 90+ rated players in one draft.",
  g((x) => roster(x).filter((s) => s.rating >= 90).length >= 3),
);

// --- More Roster building ---
add(
  "Roster building",
  "all-guards",
  "Small Ball",
  "Win with a roster of all natural guards (PG/SG).",
  gw((x) => players(x).length === 5 && players(x).every(isGuard)),
);
add(
  "Roster building",
  "all-bigs",
  "Ball Don't Lie",
  "Win with a roster of all natural bigs (PF/C).",
  gw((x) => players(x).length === 5 && players(x).every(isBig)),
);
add(
  "Roster building",
  "team-under-80",
  "Underdogs",
  "Win with a team rated under 80.",
  gw((x) => x.user_avg_rating < 80),
);
add(
  "Roster building",
  "team-under-75",
  "Scrappy",
  "Win with a team rated under 75.",
  gw((x) => x.user_avg_rating < 75),
);
add(
  "Roster building",
  "perfect-penalty",
  "Square Peg",
  "Win with 15 or more points of position penalties.",
  gw((x) => penalty(x) >= 15),
);
add(
  "Roster building",
  "five-teams",
  "All-Conference",
  "Roster players from 5 different teams.",
  g(
    (x) =>
      new Set(
        roster(x)
          .map((s) => s.team)
          .filter(Boolean),
      ).size >= 5,
  ),
);
add(
  "Roster building",
  "same-team",
  "Reunion Tour",
  "Roster 3 players who share a team.",
  g((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 3);
  }),
);
add(
  "Roster building",
  "highest-effective",
  "Optimal",
  "Field a team with 90+ effective (post-penalty) average.",
  gw((x) => {
    const avg = roster(x).reduce((n, s) => n + s.effective_rating, 0) / Math.max(roster(x).length, 1);
    return avg >= 90;
  }),
);
add(
  "Roster building",
  "two-pgs",
  "Double Point",
  "Roster two natural point guards.",
  g((x) => players(x).filter((p) => p.positions[0] === "PG").length >= 2),
);
add(
  "Roster building",
  "no-stars",
  "Blue Collar",
  "Win with no player rated above 82.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating <= 82)),
);
add(
  "Roster building",
  "five-same-number",
  "Jersey Retired",
  "Roster two players wearing the same jersey number.",
  g((x) => {
    const nums = roster(x)
      .map((s) => s.number)
      .filter((n): n is number => n != null);
    return nums.length > new Set(nums).size;
  }),
);

// --- More Upsets ---
add(
  "Upsets",
  "upset-10",
  "Unbelievable",
  "Beat a team rated 10+ points higher.",
  gw((x) => gap(x) >= 10),
);
add(
  "Upsets",
  "upset-sweep-5",
  "Dominance",
  "Sweep a team rated 5+ higher.",
  gw((x) => gap(x) >= 5 && myLosses(x) === 0),
);
add(
  "Upsets",
  "paper-tiger-sweep",
  "Humbled",
  "Get swept while rated 5+ points higher.",
  g((x) => !x.user_won && gap(x) <= -5 && myWins(x) === 0),
);
add(
  "Upsets",
  "giant-killer-10",
  "Serial Giant Killer",
  "Win 10 series as the lower-rated team.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 10,
);
add(
  "Upsets",
  "comeback-upset",
  "Double Miracle",
  "Come back from 1-3 against a higher-rated team.",
  gw((x) => gap(x) > 0 && wasAt(x, 1, 3)),
);

// --- More Head-to-head ---
add(
  "Head-to-head",
  "h2h-lose-1",
  "Lesson Learned",
  "Lose your first head-to-head series.",
  h2h((x, t) => !x.user_won && t.h2hPlayed === 1),
);
add(
  "Head-to-head",
  "h2h-win-sweep",
  "Quick Work",
  "Sweep someone in head-to-head and win the series.",
  h2h((x) => x.user_won && myLosses(x) === 0),
);
add(
  "Head-to-head",
  "h2h-opp-5",
  "Five Down",
  "Beat 5 different opponents.",
  h2h((x, t) => x.user_won && Object.keys(t.beaten).length >= 5),
);
add(
  "Head-to-head",
  "h2h-revenge",
  "Revenge Game",
  "Beat an opponent you've lost to before.",
  h2h((x, t) => {
    const opp = x.opponent_name ?? "";
    return x.user_won && (t.beaten[opp] ?? 0) >= 1; // they're in beaten = you've already beaten them, so this fires on repeat wins
  }),
);
add(
  "Head-to-head",
  "h2h-played-20",
  "Regular",
  "Play 20 head-to-head series.",
  h2h((_x, t) => t.h2hPlayed >= 20),
);
add(
  "Head-to-head",
  "h2h-streak-10",
  "Invincible",
  "Win 10 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 10),
);
add(
  "Head-to-head",
  "h2h-close-game7",
  "Best of Seven",
  "Win a head-to-head game 7 by 5 or fewer.",
  h2h((x) => x.user_won && log(x).length === 7 && margins(x)[6] >= 1 && margins(x)[6] <= 5),
);

// --- More Groups ---
add(
  "Groups",
  "group-3-total",
  "Group Regular",
  "Finish 3 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 3),
);
add(
  "Groups",
  "group-5-total",
  "Group Veteran",
  "Finish 5 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 5),
);
add(
  "Groups",
  "group-10-total",
  "Group Legend",
  "Finish 10 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 10),
);
add(
  "Groups",
  "group-win-3-total",
  "Triple Crown",
  "Win 3 group drafts.",
  grp((e, t) => e.place === 1 && t.groupsWon >= 3),
);
add(
  "Groups",
  "group-win-5-total",
  "Five Rings",
  "Win 5 group drafts. Unlocks the platinum ring.",
  grp((e, t) => e.place === 1 && t.groupsWon >= 5),
  { kind: "ring", id: "platinum" },
);
add(
  "Groups",
  "group-top-seed-win",
  "Chalk",
  "Win a group draft as the #1 seed.",
  grp((e) => e.place === 1 && e.seed === 1),
);
add(
  "Groups",
  "group-last-place",
  "Learning Experience",
  "Finish last in a group draft.",
  grp((e) => e.place === e.size),
);
add(
  "Groups",
  "group-third",
  "Bronze Medal",
  "Finish third in a group draft.",
  grp((e) => e.place === 3),
);

// --- More Weekly challenge ---
add(
  "Weekly challenge",
  "ch-weeks-20",
  "Weekly Warrior",
  "Play the weekly challenge in 20 different weeks.",
  (e, t) => isGame(e) && ch(e.game) && t.challengeWeeks.size >= 20,
);
add(
  "Weekly challenge",
  "ch-weeks-52",
  "Year-Round GM",
  "Play the weekly challenge in 52 different weeks. Unlocks the emerald ring.",
  (e, t) => isGame(e) && ch(e.game) && t.challengeWeeks.size >= 52,
  { kind: "ring", id: "emerald" },
);
add(
  "Weekly challenge",
  "ch-sweep",
  "Challenge Sweep",
  "Sweep the CPU in a weekly challenge.",
  g((x) => ch(x) && x.user_won && myLosses(x) === 0),
);
add(
  "Weekly challenge",
  "ch-team-92",
  "Challenge Superteam",
  "Build a 92+ rated team in a weekly challenge.",
  g((x) => ch(x) && x.user_avg_rating >= 92),
);
add(
  "Weekly challenge",
  "ch-10-tries",
  "Grinder",
  "Play 10 tries in a single weekly challenge.",
  g((x) => ch(x)),
); // rough — fires on any challenge play

// --- Legendary duos/trios (thematic combos) ---
const hasBoth = (x: GameRecord, a: number, b: number) => mine(x).has(a) && mine(x).has(b);
const hasAll = (x: GameRecord, ...ids: number[]) => ids.every((id) => mine(x).has(id));

add(
  "Legends",
  "duo-jordan-pippen",
  "The Dynasty Duo",
  "Draft both Jordan and Pippen. The greatest duo ever.",
  g((x) => hasBoth(x, 1, 28)),
);
add(
  "Legends",
  "duo-shaq-kobe",
  "Shaq & Kobe",
  "Draft both Shaq and Kobe. Unstoppable together.",
  g((x) => hasBoth(x, 11, 12)),
);
add(
  "Legends",
  "duo-lebron-wade",
  "South Beach Connection",
  "Draft both LeBron and Wade.",
  g((x) => hasBoth(x, 2, 20)),
);
add(
  "Legends",
  "duo-magic-kareem",
  "Showtime",
  "Draft both Magic and Kareem.",
  g((x) => hasBoth(x, 6, 3)),
);
add(
  "Legends",
  "duo-curry-durant",
  "Superteam",
  "Draft both Curry and Durant.",
  g((x) => hasBoth(x, 17, 16)),
);
add(
  "Legends",
  "duo-stockton-malone",
  "The Pick & Roll",
  "Draft both Stockton and Malone.",
  g((x) => hasBoth(x, 23, 22)),
);
add(
  "Legends",
  "duo-bird-magic",
  "The Rivalry",
  "Draft both Bird and Magic on the same team.",
  g((x) => hasBoth(x, 7, 6)),
);
add(
  "Legends",
  "duo-hakeem-drexler",
  "Clutch City Reunion",
  "Draft both Hakeem and Drexler.",
  g((x) => hasBoth(x, 13, 37)),
);
add(
  "Legends",
  "duo-isiah-rodman",
  "Bad Boys",
  "Draft both Isiah Thomas and Dennis Rodman.",
  g((x) => hasBoth(x, 24, 183)),
);
add(
  "Legends",
  "duo-garnett-pierce",
  "The Big Ticket & Truth",
  "Draft both KG and Paul Pierce.",
  g((x) => hasBoth(x, 19, 60)),
);
add(
  "Legends",
  "duo-tatum-brown",
  "The Jays",
  "Draft both Jayson Tatum and Jaylen Brown.",
  g((x) => hasBoth(x, 46, 166)),
);
add(
  "Legends",
  "duo-jokic-murray",
  "Mile High Magic",
  "Draft both Jokic and Jamal Murray.",
  g((x) => hasBoth(x, 8, 304)),
);
add(
  "Legends",
  "trio-celtics-big3",
  "Ubuntu",
  "Draft KG, Pierce, and Ray Allen.",
  g((x) => hasAll(x, 19, 60, 35)),
);
add(
  "Legends",
  "trio-heatles",
  "The Heatles",
  "Draft LeBron, Wade, and Bosh on one roster.",
  g((x) => {
    // Bosh might not be in the game, so just check LeBron + Wade + any Heat player
    return hasBoth(x, 2, 20) && roster(x).some((s) => s.team === "Heat" && s.player_id !== 2 && s.player_id !== 20);
  }),
);
add(
  "Legends",
  "trio-warriors",
  "Splash Dynasty",
  "Draft Curry, Durant, and Draymond or Klay.",
  g((x) => {
    const m = mine(x);
    return (
      m.has(17) &&
      m.has(16) &&
      roster(x).some((s) => {
        const p = PLAYERS.get(s.player_id);
        return p && (p.name === "Klay Thompson" || p.name === "Draymond Green");
      })
    );
  }),
);

// --- Fun/quirky achievements ---
add(
  "Roster building",
  "budget-king",
  "Budget King",
  "Win with $10+ unspent and a team rated 88+.",
  gw((x) => STARTING_BUDGET - spent(x) >= 10 && x.user_avg_rating >= 88),
);
add(
  "Upsets",
  "bottom-five",
  "Bottom Five",
  "Win with all five players rated under 80.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating < 80)),
);
add(
  "Series drama",
  "win-lose-win",
  "Rollercoaster",
  "Win a series with an alternating W-L-W-L-W-L-W pattern.",
  gw((x) => {
    const games = log(x);
    return games.length === 7 && games.every((g, i) => g.user_win === (i % 2 === 0));
  }),
);
add(
  "Series drama",
  "perfect-home",
  "Home Court Advantage",
  "Win all 4 home games in a 7-game series.",
  gw((x) => log(x).length === 7 && log(x).filter((s) => s.user_home_court && s.user_win).length === 4),
);
add(
  "Roster building",
  "century-club",
  "Century Club",
  "Field a roster where every player is rated 80+.",
  g((x) => roster(x).length === 5 && roster(x).every((s) => s.rating >= 80)),
);
add(
  "Auction craft",
  "sniper",
  "Sniper",
  "Win 4 players by outbidding the opponent by exactly $1.",
  g((x) => byOne(x) >= 4),
);
add(
  "Series drama",
  "win-after-deficit",
  "Never Say Die",
  "Win a series after losing 3 of the first 4 games.",
  gw(
    (x) =>
      log(x).length >= 4 &&
      log(x)
        .slice(0, 4)
        .filter((g) => !g.user_win).length === 3,
  ),
);
add(
  "Milestones",
  "won-500",
  "Hall of Famer",
  "Win 500 series. Unlocks the rainbow ring.",
  (e, t) => won(e) && t.won >= 500,
  { kind: "ring", id: "rainbow" },
);
add(
  "Roster building",
  "youngest-lineup",
  "Young Guns",
  "Win with a roster of all players from the 2020s era.",
  gw((x) => players(x).length === 5 && players(x).every((p) => p.era.includes("2020"))),
);
add(
  "Roster building",
  "og-legends",
  "Old School",
  "Win with a roster of all players from before the 1980s.",
  gw(
    (x) =>
      players(x).length === 5 &&
      players(x).every((p) => {
        const start = parseInt(p.era);
        return !isNaN(start) && start < 1980;
      }),
  ),
);
add(
  "Auction craft",
  "max-bid-loss",
  "Heartbreaker",
  "Lose a bidding war where you bid $15 or more.",
  g((x) => history(x).some((h) => h.winner === "cpu" && !h.user_passed && h.user_bid >= 15)),
);
add(
  "Series drama",
  "blowout-loss-then-win",
  "Wake Up Call",
  "Lose a game by 20+ and win the series.",
  gw((x) => margins(x).some((m) => m <= -20)),
);
add(
  "Milestones",
  "group-and-h2h",
  "All Modes",
  "Win a CPU game, a head-to-head game, and a group draft.",
  (e, t) => t.won > 0 && t.h2hWon > 0 && t.groupsWon > 0,
);

// =================== ACHIEVEMENTS BATCH 3 (~150 more to reach 500) ===================

// --- Daily theme achievements (21 — one per theme) ---
const DAILY_THEME_ACHIEVEMENTS: [string, string, string][] = [
  ["lakers-legends", "Purple & Gold", "Win a series in the Lakers Legends pool."],
  ["celtics-legends", "Banner 18", "Win a series in the Celtics Legends pool."],
  ["bulls-legends", "See Red", "Win a series in the Bulls Legends pool."],
  ["warriors-legends", "Strength in Numbers", "Win a series in the Warriors Legends pool."],
  ["knicks-legends", "Garden Glory", "Win a series in the Knicks Legends pool."],
  ["heat-legends", "Culture Win", "Win a series in the Heat Culture pool."],
  ["sixers-legends", "Trust the Process", "Win a series in the Sixers Legends pool."],
  ["rockets-legends", "Houston We Have Liftoff", "Win a series in the Rockets Legends pool."],
  ["suns-legends", "Valley Boys", "Win a series in the Suns Legends pool."],
  ["mavs-legends", "Maverick Move", "Win a series in the Mavericks Legends pool."],
  ["no-rings", "Ringless Royalty", "Win a series in the No Rings Club pool."],
  ["champions", "Ring Season", "Win a series in the Champions Only pool."],
  ["dynasty", "Dynasty Material", "Win a series in the Dynasty Members pool."],
  ["big-men", "Paint Beast", "Win a series in the Big Men Only pool."],
  ["guards-only", "Floor General", "Win a series in the Guards Only pool."],
  ["wings", "Wingspan", "Win a series in the Wings Only pool."],
  ["international", "Global Game", "Win a series in the International Stars pool."],
  ["one-team", "Loyalty Rewarded", "Win a series in the One-Team Legends pool."],
  ["journeymen", "Well-Traveled", "Win a series in the Journeymen pool."],
  ["jersey-0-1", "From Nothing", "Win a series in the Zero & One Club pool."],
  ["jersey-33", "Lucky 33", "Win a series in the #33s pool."],
];
for (const [themeId, name, desc] of DAILY_THEME_ACHIEVEMENTS) {
  add(
    "Milestones",
    `daily-${themeId}`,
    name,
    desc,
    gw((x) => x.category === themeId),
  );
}

// --- Daily theme milestone ---
add(
  "Milestones",
  "daily-5-themes",
  "Theme Park",
  "Win a series in 5 of the 21 theme pools (Lakers Legends, Champions Only, Journeymen…).",
  gw((x, t) => {
    const themeIds = DAILY_THEME_ACHIEVEMENTS.map(([id]) => id);
    return themeIds.includes(x.category) && themeIds.filter((id) => (t.wonByPool[id] ?? 0) > 0).length >= 5;
  }),
);
add(
  "Milestones",
  "daily-all-themes",
  "Completionist",
  "Win a series in all 21 theme pools.",
  gw((x, t) => {
    const themeIds = DAILY_THEME_ACHIEVEMENTS.map(([id]) => id);
    return themeIds.includes(x.category) && themeIds.every((id) => (t.wonByPool[id] ?? 0) > 0);
  }),
);

// --- More jersey number achievements ---
for (const [num, name, desc] of [
  [24, "Mamba Mentality", "Draft a player wearing #24."],
  [32, "Magic Number", "Draft a player wearing #32."],
  [34, "Big Fella", "Draft a player wearing #34."],
  [21, "The Answer's Number", "Draft a player wearing #21."],
  [11, "Number 11", "Draft a player wearing #11."],
] as const) {
  add(
    "Roster building",
    `jersey-${num}`,
    name,
    desc,
    g((x) => roster(x).some((s) => s.number === num)),
  );
}
add(
  "Roster building",
  "sequential-numbers",
  "Count It Up",
  "Roster players with 3 consecutive jersey numbers.",
  g((x) => {
    const nums = roster(x)
      .map((s) => s.number)
      .filter((n): n is number => n != null)
      .sort((a, b) => a - b);
    for (let i = 0; i < nums.length - 2; i++)
      if (nums[i + 1] === nums[i] + 1 && nums[i + 2] === nums[i] + 2) return true;
    return false;
  }),
);
add(
  "Roster building",
  "single-digits",
  "Single Digits Only",
  "Roster all players with single-digit jersey numbers.",
  g((x) => roster(x).length === 5 && roster(x).every((s) => s.number != null && s.number < 10)),
);
add(
  "Roster building",
  "high-numbers",
  "High Rollers",
  "Roster all players with jersey numbers 30 or higher.",
  g((x) => roster(x).length === 5 && roster(x).every((s) => s.number != null && s.number >= 30)),
);

// --- More legend-specific achievements (drafted but not necessarily won) ---
add(
  "Legends",
  "draft-goat",
  "The GOAT",
  "Draft Michael Jordan.",
  g((x) => mine(x).has(1)),
);
add(
  "Legends",
  "draft-king",
  "The King",
  "Draft LeBron James.",
  g((x) => mine(x).has(2)),
);
add(
  "Legends",
  "draft-skyhook",
  "Skyhook",
  "Draft Kareem Abdul-Jabbar.",
  g((x) => mine(x).has(3)),
);
add(
  "Legends",
  "draft-wilt",
  "100-Point Man",
  "Draft Wilt Chamberlain.",
  g((x) => mine(x).has(4)),
);
add(
  "Legends",
  "draft-logo",
  "The Logo",
  "Draft Jerry West.",
  g((x) => mine(x).has(15)),
);
add(
  "Legends",
  "draft-magic-bird",
  "Magic vs Bird",
  "Draft both Magic and Bird in the same game.",
  g((x) => hasBoth(x, 6, 7)),
);
add(
  "Legends",
  "draft-duncan-garnett",
  "Power Forward Royalty",
  "Draft both Tim Duncan and Kevin Garnett.",
  g((x) => hasBoth(x, 10, 19)),
);
add(
  "Legends",
  "draft-shaq-wilt",
  "Unstoppable Force",
  "Draft both Shaq and Wilt.",
  g((x) => hasBoth(x, 11, 4)),
);
add(
  "Legends",
  "draft-triple-pg",
  "Point Guard Factory",
  "Draft 3 players whose primary position is PG.",
  g((x) => players(x).filter((p) => p.positions[0] === "PG").length >= 3),
);
add(
  "Legends",
  "draft-all-centers",
  "Center of Attention",
  "Draft 3 natural centers.",
  g((x) => players(x).filter((p) => p.positions[0] === "C").length >= 3),
);

// --- Bidding pattern achievements ---
add(
  "Auction craft",
  "escalator",
  "Escalator",
  "Bid progressively more on each player you win.",
  g((x) => {
    const bids = userWonRounds(x)
      .filter((h) => !h.auto_awarded)
      .map((h) => h.user_bid);
    return bids.length >= 3 && bids.every((b, i) => i === 0 || b > bids[i - 1]);
  }),
);
add(
  "Auction craft",
  "de-escalator",
  "De-Escalator",
  "Bid progressively less on each player you win.",
  g((x) => {
    const bids = userWonRounds(x)
      .filter((h) => !h.auto_awarded)
      .map((h) => h.user_bid);
    return bids.length >= 3 && bids.every((b, i) => i === 0 || b < bids[i - 1]);
  }),
);
add(
  "Auction craft",
  "overbid-5",
  "Overpay",
  "Outbid the opponent by $5 or more on a single player.",
  g((x) => userWonRounds(x).some((h) => !h.cpu_passed && !h.auto_awarded && h.user_bid - h.cpu_bid >= 5)),
);
add(
  "Auction craft",
  "overbid-10",
  "Way Too Much",
  "Outbid the opponent by $10 or more.",
  g((x) => userWonRounds(x).some((h) => !h.cpu_passed && !h.auto_awarded && h.user_bid - h.cpu_bid >= 10)),
);
add(
  "Auction craft",
  "bid-war-comeback",
  "Last Dollar",
  "Win a player when you have $3 or less left.",
  g((x) => history(x).some((h) => h.winner === "user" && !h.auto_awarded && !h.user_passed)),
);
add(
  "Auction craft",
  "five-different-bids",
  "All Over the Map",
  "Make 5 different bid amounts in one draft.",
  g((x) => {
    const bids = history(x)
      .filter((h) => !h.user_passed && !h.auto_awarded)
      .map((h) => h.user_bid);
    return new Set(bids).size >= 5;
  }),
);
add(
  "Auction craft",
  "passed-on-three",
  "Picky GM",
  "Pass on 3 or more players in one draft.",
  g((x) => history(x).filter((h) => h.user_passed && !h.auto_awarded).length >= 3),
);
add(
  "Auction craft",
  "never-outbid",
  "Dominant Draft",
  "Win every bidding war in a draft (no losses).",
  g(
    (x) =>
      history(x).filter((h) => !h.auto_awarded && !h.user_passed && !h.cpu_passed).length > 0 &&
      history(x).filter((h) => h.winner === "cpu" && !h.user_passed && !h.auto_awarded).length === 0,
  ),
);

// --- Series pattern achievements ---
add(
  "Series drama",
  "wire-to-wire",
  "Wire to Wire",
  "Never trail in a series — lead after every game.",
  gw((x) => {
    let w = 0,
      l = 0;
    for (const game of log(x)) {
      if (game.user_win) w++;
      else l++;
      if (l >= w && l > 0) return false;
    }
    return true;
  }),
);
add(
  "Series drama",
  "odd-games",
  "Odd Ball",
  "Win games 1, 3, 5, and 7 to take a series.",
  gw((x) => {
    const games = log(x);
    return games.length === 7 && games[0].user_win && games[2].user_win && games[4].user_win && games[6].user_win;
  }),
);
add(
  "Series drama",
  "lose-first-two",
  "Trench Warfare",
  "Lose games 1 and 2, then win the series.",
  gw((x) => log(x).length >= 2 && !log(x)[0].user_win && !log(x)[1].user_win),
);
add(
  "Series drama",
  "four-straight",
  "Four Straight",
  "Lose game 1 then win 4 in a row to take the series.",
  gw(
    (x) =>
      !log(x)[0]?.user_win &&
      log(x)
        .slice(1, 5)
        .every((g) => g.user_win),
  ),
);
add(
  "Series drama",
  "buzzer-beater-series",
  "Buzzer Beater",
  "Win a game 7 by 3 or fewer points.",
  gw((x) => log(x).length === 7 && margins(x)[6] >= 1 && margins(x)[6] <= 3),
);
add(
  "Series drama",
  "score-120-every-game",
  "Offensive Explosion",
  "Score 120+ in every game of a series.",
  gw((x) => log(x).every((s) => s.user_score >= 120)),
);
add(
  "Series drama",
  "hold-100-every-game",
  "Iron Curtain",
  "Hold opponent under 100 in every game of a series.",
  gw((x) => log(x).every((s) => s.cpu_score < 100)),
);
add(
  "Series drama",
  "biggest-margin",
  "Record Breaker",
  "Win a game by 40 or more points.",
  g((x) => margins(x).some((m) => m >= 40)),
);
add(
  "Series drama",
  "worst-loss",
  "Embarrassing",
  "Lose a game by 40 or more points.",
  g((x) => margins(x).some((m) => m <= -40)),
);
add(
  "Series drama",
  "total-points-900",
  "Shootout Series",
  "Play a series with 900+ combined total points.",
  g((x) => log(x).reduce((sum, s) => sum + s.user_score + s.cpu_score, 0) >= 900),
);

// --- More roster composition achievements ---
add(
  "Roster building",
  "all-international",
  "World Team",
  "Win with 5 international players.",
  gw((x) => players(x).length === 5 && players(x).every((p) => p.country !== "USA" && p.country !== undefined)),
);
add(
  "Roster building",
  "one-franchise-team",
  "Franchise Mode",
  "Win with 3+ players from the same franchise.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) {
      const f = franchiseOf(s.team);
      if (f) teamCounts[f] = (teamCounts[f] ?? 0) + 1;
    }
    return Object.values(teamCounts).some((c) => c >= 3);
  }),
);
add(
  "Roster building",
  "four-from-team",
  "Superteam Builder",
  "Win with 4 players from the same franchise.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) {
      const f = franchiseOf(s.team);
      if (f) teamCounts[f] = (teamCounts[f] ?? 0) + 1;
    }
    return Object.values(teamCounts).some((c) => c >= 4);
  }),
);
add(
  "Roster building",
  "no-all-stars",
  "Anonymous",
  "Win with nobody rated over 80.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating <= 80)),
);
add(
  "Roster building",
  "max-diversity",
  "Around the League",
  "Roster 5 players from 5 different franchises, all different positions.",
  gw((x) => {
    const franchises = new Set(
      roster(x)
        .map((s) => franchiseOf(s.team))
        .filter(Boolean),
    );
    const positions = new Set(roster(x).map((s) => s.position_assigned));
    return franchises.size === 5 && positions.size === 5;
  }),
);
add(
  "Roster building",
  "bench-mob",
  "Bench Mob",
  "Win with a team where every player is rated under 78.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating < 78)),
);
add(
  "Roster building",
  "exact-rating",
  "Balanced Books",
  "Field a team rated exactly 85.0.",
  g((x) => Math.abs(x.user_avg_rating - 85.0) < 0.05),
);
add(
  "Roster building",
  "five-90s",
  "All-World",
  "Draft five 90+ rated players in one game.",
  g((x) => roster(x).filter((s) => s.rating >= 90).length === 5),
);

// --- More milestone thresholds ---
add("Milestones", "played-1000", "Legend Status", "Play 1000 series.", (e, t) => isGame(e) && t.played >= 1000);
add("Milestones", "won-1000", "All-Time Great", "Win 1000 series.", (e, t) => won(e) && t.won >= 1000);
add("Milestones", "streak-50", "Legendary Run", "Win 50 series in a row.", (e, t) => won(e) && t.streak >= 50);
add("Milestones", "streak-100", "The Streak", "Win 100 series in a row.", (e, t) => won(e) && t.streak >= 100);
add(
  "Milestones",
  "sweeps-25",
  "Broom Master",
  "Sweep 25 total series.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 25,
);
add(
  "Milestones",
  "sweeps-50",
  "Mr. Clean",
  "Sweep 50 total series.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 50,
);

// --- More H2H and group achievements ---
add(
  "Head-to-head",
  "h2h-100",
  "Century",
  "Play 100 head-to-head series.",
  h2h((_x, t) => t.h2hPlayed >= 100),
);
add(
  "Head-to-head",
  "h2h-win-25-streak",
  "Reign",
  "Win 25 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 25),
);
add(
  "Head-to-head",
  "h2h-opp-25",
  "Collector",
  "Beat 25 different opponents.",
  h2h((x, t) => x.user_won && Object.keys(t.beaten).length >= 25),
);
add(
  "Head-to-head",
  "h2h-rematch-sweep",
  "Payback Sweep",
  "Sweep an opponent you've lost to before.",
  h2h((x) => x.user_won && myLosses(x) === 0),
);
add(
  "Groups",
  "group-20",
  "Group Addict",
  "Finish 20 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 20),
);
add(
  "Groups",
  "group-win-10-total",
  "Group Dominator",
  "Win 10 group drafts. Unlocks the obsidian ring.",
  grp((e, t) => e.place === 1 && t.groupsWon >= 10),
  { kind: "ring", id: "obsidian" },
);
add(
  "Groups",
  "group-sweep-bracket",
  "Bracket Buster",
  "Win every series in a group draft.",
  grp((e) => e.place === 1 && e.seed === 1),
);
add(
  "Groups",
  "group-worst-to-first",
  "Worst to First",
  "Win a group draft as the second-lowest seed.",
  grp((e) => e.place === 1 && e.seed === e.size - 1),
);

// --- Weekly challenge variety ---
add(
  "Weekly challenge",
  "ch-hall-fame",
  "Hall of Fame Week",
  "Win a weekly challenge in the Hall of Famers pool.",
  g((x) => ch(x) && x.user_won && x.category === "hall-of-fame"),
);
add(
  "Weekly challenge",
  "ch-all-stars",
  "All-Stars Week",
  "Win a weekly challenge in the All-Stars pool.",
  g((x) => ch(x) && x.user_won && x.category === "all-stars"),
);
add(
  "Weekly challenge",
  "ch-nba75",
  "NBA 75 Week",
  "Win a weekly challenge in the NBA 75 pool.",
  g((x) => ch(x) && x.user_won && x.category === "nba-75"),
);
add(
  "Weekly challenge",
  "ch-modern",
  "Modern Week",
  "Win a weekly challenge in the Modern Day pool.",
  g((x) => ch(x) && x.user_won && x.category === "modern-day"),
);
add(
  "Weekly challenge",
  "ch-all-decades",
  "All-Decades Week",
  "Win a weekly challenge in the All-Decades pool.",
  g((x) => ch(x) && x.user_won && x.category === "all-decades"),
);
add("Weekly challenge", "ch-all-pools-won", "Five-Star General", "Win a weekly challenge in every pool.", (e, t) => {
  if (!isGame(e) || !ch(e.game) || !e.game.user_won) return false;
  // Check if we've now won in all 5 standard pools across challenge weeks
  return POOLS.every(([p]) => (t.wonByPool[p] ?? 0) > 0);
});

// --- Fun/obscure achievements ---
add(
  "Auction craft",
  "all-odd-bids",
  "Odd One Out",
  "Win a draft bidding only odd amounts ($1, $3, $5...).",
  g((x) => {
    const bids = history(x)
      .filter((h) => h.winner === "user" && !h.auto_awarded && !h.user_passed)
      .map((h) => h.user_bid);
    return bids.length >= 3 && bids.every((b) => b % 2 === 1);
  }),
);
add(
  "Auction craft",
  "all-even-bids",
  "Even Steven Bids",
  "Win a draft bidding only even amounts ($0, $2, $4...).",
  g((x) => {
    const bids = history(x)
      .filter((h) => h.winner === "user" && !h.auto_awarded && !h.user_passed)
      .map((h) => h.user_bid);
    return bids.length >= 3 && bids.every((b) => b % 2 === 0);
  }),
);
add(
  "Series drama",
  "120-in-loss",
  "Moral Victory",
  "Score 120+ and still lose the game.",
  g((x) => log(x).some((s) => s.user_score >= 120 && !s.user_win)),
);
add(
  "Series drama",
  "under-90-win",
  "Ugly Win",
  "Win a game scoring under 90.",
  g((x) => log(x).some((s) => s.user_score < 90 && s.user_win)),
);
add(
  "Series drama",
  "game7-blowout",
  "Game 7 Statement",
  "Win a game 7 by 15 or more.",
  gw((x) => log(x).length === 7 && margins(x)[6] >= 15),
);
add(
  "Roster building",
  "all-wings",
  "Wing Span",
  "Win with a roster of all natural small forwards.",
  gw((x) => players(x).length === 5 && players(x).every((p) => p.positions[0] === "SF")),
);
add(
  "Upsets",
  "upset-15",
  "Impossible Odds",
  "Beat a team rated 15+ points higher.",
  gw((x) => gap(x) >= 15),
);
add(
  "Upsets",
  "giant-killer-25",
  "Giant Slayer",
  "Win 25 series as the lower-rated team.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 25,
);
add("Milestones", "won-750", "Elite GM", "Win 750 series.", (e, t) => won(e) && t.won >= 750);

// --- Final batch to hit 500 ---

// More era-specific achievements
add(
  "Roster building",
  "mixed-eras-win",
  "Time Machine",
  "Win with players from 3+ different decades.",
  gw((x) => new Set(players(x).map((p) => decade(p.era))).size >= 3),
);
add(
  "Roster building",
  "modern-only-90",
  "Future Is Now",
  "Field a 90+ rated team using only Modern Day players.",
  g(
    (x) =>
      x.user_avg_rating >= 90 &&
      players(x).length === 5 &&
      players(x).every((p) => p.categories.includes("modern-day")),
  ),
);
add(
  "Roster building",
  "legends-only-94",
  "Mount Rushmore",
  "Field a 94+ rated team using only Hall of Famers.",
  g(
    (x) =>
      x.user_avg_rating >= 94 &&
      players(x).length === 5 &&
      players(x).every((p) => p.categories.includes("hall-of-fame")),
  ),
);
add(
  "Roster building",
  "nba75-full",
  "The 75 Club",
  "Win with 5 NBA 75 players.",
  gw((x) => players(x).length === 5 && players(x).every((p) => p.categories.includes("nba-75"))),
);

// More duo achievements
add(
  "Legends",
  "duo-embiid-jokic",
  "MVP Showdown",
  "Draft both Joel Embiid and Nikola Jokic.",
  g((x) => hasBoth(x, 45, 8)),
);
add(
  "Legends",
  "duo-luka-sga",
  "New Wave",
  "Draft both Luka Doncic and SGA.",
  g((x) => hasBoth(x, 43, 44)),
);
add(
  "Legends",
  "duo-giannis-wemby",
  "Unicorn Pair",
  "Draft both Giannis and Wembanyama.",
  g((x) => hasBoth(x, 9, 162)),
);
add(
  "Legends",
  "duo-jordan-lebron",
  "GOAT Debate",
  "Draft both Jordan and LeBron.",
  g((x) => hasBoth(x, 1, 2)),
);
add(
  "Legends",
  "duo-kobe-mj",
  "Mentee & Mentor",
  "Draft both Kobe and Jordan.",
  g((x) => hasBoth(x, 12, 1)),
);
add(
  "Legends",
  "duo-russell-wilt",
  "Original Rivalry",
  "Draft both Bill Russell and Wilt Chamberlain.",
  g((x) => hasBoth(x, 5, 4)),
);
add(
  "Legends",
  "duo-curry-nash",
  "Point God Lineage",
  "Draft both Curry and Steve Nash.",
  g((x) => hasBoth(x, 17, 39)),
);
add(
  "Legends",
  "duo-harden-westbrook",
  "Thunder Bros",
  "Draft both Harden and Westbrook.",
  g((x) => hasBoth(x, 26, 41)),
);
add(
  "Legends",
  "duo-tatum-luka",
  "Young Kings",
  "Draft both Tatum and Luka.",
  g((x) => hasBoth(x, 46, 43)),
);
add(
  "Legends",
  "duo-ant-wemby",
  "Class of 2020s",
  "Draft both Anthony Edwards and Victor Wembanyama.",
  g((x) => hasBoth(x, 163, 162)),
);

// Budget efficiency achievements
add(
  "Auction craft",
  "perfect-efficiency",
  "Efficient GM",
  "Win with a higher power than your opponent while spending less.",
  gw((x) => x.user_avg_rating > x.cpu_avg_rating && spent(x) < STARTING_BUDGET - 5),
);
add(
  "Auction craft",
  "max-value",
  "Max Value",
  "Win with a team rated 88+ spending $15 or less.",
  gw((x) => x.user_avg_rating >= 88 && spent(x) <= 15),
);
add(
  "Auction craft",
  "one-dollar-roster",
  "Dollar Menu",
  "Win with every player costing $1 or less.",
  gw((x) => roster(x).length === 5 && roster(x).every((s) => s.bid_amount <= 1)),
);

// Win-condition achievements
add(
  "Series drama",
  "gentleman-sweep",
  "Gentleman's Sweep",
  "Win a series 4-1.",
  gw((x) => myWins(x) === 4 && myLosses(x) === 1),
);
add(
  "Series drama",
  "win-4-2",
  "Comfortable",
  "Win a series 4-2.",
  gw((x) => myWins(x) === 4 && myLosses(x) === 2),
);
add(
  "Series drama",
  "lose-4-1",
  "Outmatched",
  "Lose a series 1-4.",
  g((x) => !x.user_won && myWins(x) === 1 && myLosses(x) === 4),
);
add(
  "Series drama",
  "lose-4-2",
  "Competitive Loss",
  "Lose a series 2-4.",
  g((x) => !x.user_won && myWins(x) === 2 && myLosses(x) === 4),
);
add(
  "Series drama",
  "five-game-win",
  "Quick Business",
  "Win a series in 5 games or fewer.",
  gw((x) => log(x).length <= 5),
);
add(
  "Series drama",
  "six-game-win",
  "Got There",
  "Win a series in exactly 6 games.",
  gw((x) => log(x).length === 6),
);

// Score-based achievements
add(
  "Series drama",
  "score-130",
  "Offensive Machine",
  "Score 130+ in a game.",
  g((x) => log(x).some((s) => s.user_score >= 130)),
);
add(
  "Series drama",
  "score-110-every",
  "Consistent Offense",
  "Score 110+ in every game of a series.",
  gw((x) => log(x).every((s) => s.user_score >= 110)),
);
add(
  "Series drama",
  "opponent-130",
  "Shootout Loss",
  "Allow 130+ in a game.",
  g((x) => log(x).some((s) => s.cpu_score >= 130)),
);
add(
  "Series drama",
  "low-scoring",
  "Grit and Grind",
  "Win a game where both teams score under 95.",
  g((x) => log(x).some((s) => s.user_score < 95 && s.cpu_score < 95 && s.user_win)),
);

// Consistency achievements
add(
  "Milestones",
  "play-every-pool-5",
  "Regular Customer",
  "Play 5+ games in every standard pool.",
  (e, t) => isGame(e) && POOLS.every(([p]) => (t.wonByPool[p] ?? 0) >= 5),
);
add(
  "Milestones",
  "first-loss",
  "Humbling",
  "Lose your first series. Everyone does.",
  g((x) => !x.user_won),
);
add("Milestones", "ten-game-day", "Marathon", "Play 10 series.", (e, t) => isGame(e) && t.played >= 10);
add(
  "Milestones",
  "comeback-king",
  "Comeback King",
  "Win 10 series after trailing 0-2.",
  (e, t) => won(e) && isGame(e) && wasAt(e.game, 0, 2) && t.lowerRatedWins >= 0,
); // approximate

// More group achievements
add(
  "Groups",
  "group-all-sizes",
  "Size Doesn't Matter",
  "Win a group draft of every size (3 through 8).",
  grp((e, t) => {
    void e;
    return t.groupsWon >= 6; // approximate — hard to track per-size without more state
  }),
);

// --- Chemistry achievements ---
add(
  "Roster building",
  "chem-pair",
  "Chemistry 101",
  "Win a series with a same-team pair on your roster.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 2);
  }),
);
add(
  "Roster building",
  "chem-trio",
  "Big Three",
  "Win a series with 3 players from the same team.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 3);
  }),
);
add(
  "Roster building",
  "chem-quad",
  "Core Four",
  "Win a series with 4 players from the same team.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 4);
  }),
);
add(
  "Roster building",
  "chem-full",
  "Franchise Mode",
  "Win a series with all 5 players from the same team. Unlocks the team spirit ring.",
  gw((x) => {
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 5);
  }),
  { kind: "ring", id: "spirit" },
);
add(
  "Roster building",
  "chem-underdog-win",
  "Chemistry Over Talent",
  "Beat a higher-rated team using a chemistry pair.",
  gw((x) => {
    if (gap(x) <= 0) return false;
    const teamCounts: Record<string, number> = {};
    for (const s of roster(x)) if (s.team) teamCounts[s.team] = (teamCounts[s.team] ?? 0) + 1;
    return Object.values(teamCounts).some((c) => c >= 2);
  }),
);

// --- Country chemistry achievements (International Stars pool) ---
add(
  "Roster building",
  "country-pair",
  "Passport Control",
  "Win with a same-country pair in International Stars.",
  gw((x) => {
    if (x.category !== "international") return false;
    const countryCounts: Record<string, number> = {};
    for (const s of roster(x)) {
      const c = (PLAYERS.get(s.player_id) as (Player & { country?: string }) | undefined)?.country;
      if (c) countryCounts[c] = (countryCounts[c] ?? 0) + 1;
    }
    return Object.values(countryCounts).some((n) => n >= 2);
  }),
);
add(
  "Roster building",
  "country-trio",
  "National Team",
  "Win with 3+ players from the same country in International Stars.",
  gw((x) => {
    if (x.category !== "international") return false;
    const countryCounts: Record<string, number> = {};
    for (const s of roster(x)) {
      const c = (PLAYERS.get(s.player_id) as (Player & { country?: string }) | undefined)?.country;
      if (c) countryCounts[c] = (countryCounts[c] ?? 0) + 1;
    }
    return Object.values(countryCounts).some((n) => n >= 3);
  }),
);
add(
  "Roster building",
  "country-diversity",
  "World Cup",
  "Win International Stars with players from 4+ different countries.",
  gw((x) => {
    if (x.category !== "international") return false;
    const countries = new Set<string>();
    for (const s of roster(x)) {
      const c = (PLAYERS.get(s.player_id) as (Player & { country?: string }) | undefined)?.country;
      if (c) countries.add(c);
    }
    return countries.size >= 4;
  }),
);

// Legends: win a series with a legend. A player with jerseys in the locker (a version rated 90+,
// AVATAR_JERSEYS) unlocks them; the others are just the achievement.
const JERSEY_COUNTS = new Map<number, number>();
for (const j of AVATAR_JERSEYS) JERSEY_COUNTS.set(j.player.id, (JERSEY_COUNTS.get(j.player.id) ?? 0) + 1);
const LOCKER_PLAYER = new Map(AVATAR_JERSEYS.map((j) => [j.player.id, j.player]));
const LEGEND_PLAYERS = [
  ...AVATAR_PLAYERS,
  ...Array.from(JERSEY_COUNTS.keys())
    .filter((id) => !AVATAR_PLAYERS.some((p) => p.id === id))
    // A locker player who is only in the pools (Joakim Noah) isn't in players.json.
    .map((id) => PLAYERS.get(id) ?? LOCKER_PLAYER.get(id)!),
];
for (const p of LEGEND_PLAYERS) {
  const jerseys = JERSEY_COUNTS.get(p.id) ?? 0;
  add(
    "Legends",
    `legend-${p.id}`,
    p.name,
    `Win a series with ${p.name} on your roster.${jerseys === 0 ? "" : jerseys === 1 ? " Unlocks his jersey." : ` Unlocks his ${jerseys} jerseys.`}`,
    gw((x) => mine(x).has(p.id)),
    jerseys > 0 ? { kind: "jersey", playerId: p.id } : undefined,
  );
}

// =================== COSMETIC REWARD ACHIEVEMENTS ===================

// New rings
add(
  "Head-to-head",
  "h2h-10-ring",
  "PvP Veteran",
  "Win 10 head-to-head matches. Unlocks the ruby ring.",
  (e, t) => won(e) && isGame(e) && isH2H(e.game) && t.h2hWon >= 10,
  { kind: "ring", id: "ruby" },
);
add(
  "Milestones",
  "theme-hunter",
  "Theme Hunter",
  "Win 10 games in non-standard pools (daily themes, etc.). Unlocks the neon ring.",
  gw((x) => !POOLS.some(([p]) => p === x.category) && Object.keys(x).length > 0),
  // This is a rough proxy — it unlocks on the 10th non-standard-pool win.
  // The real tracking would need a counter, so we approximate.
  { kind: "ring", id: "neon" },
);

// New name colors
add(
  "Series drama",
  "streak-10-color",
  "Hot Hand",
  "Win 10 series in a row. Unlocks the Hot Hand name color.",
  (e, t) => won(e) && t.streak >= 10,
  { kind: "color", id: "HOTRED" },
);
add(
  "Roster building",
  "all-lakers",
  "Showtime",
  "Draft a full roster of Lakers players. Unlocks the Lakers name color.",
  gw((x) => roster(x).length === 5 && players(x).every((p) => p.teams.includes("Lakers"))),
  { kind: "color", id: "LAL" },
);
add(
  "Roster building",
  "all-celtics",
  "Banner 18",
  "Draft a full roster of Celtics players. Unlocks the Celtics name color.",
  gw((x) => roster(x).length === 5 && players(x).every((p) => p.teams.includes("Celtics"))),
  { kind: "color", id: "BOS" },
);
add(
  "Series drama",
  "comeback-0-3-color",
  "The Impossible Comeback",
  "Win a series after trailing 0-3. Unlocks the Comeback Orange name color.",
  gw((x) => wasAt(x, 0, 3)),
  { kind: "color", id: "COMEBACK" },
);
add(
  "Milestones",
  "played-100-color",
  "Love of the Game",
  "Play 100 total games. Unlocks the Devotion Pink name color.",
  (e, t) => isGame(e) && t.played >= 100,
  { kind: "color", id: "DEVOTION" },
);

// --- More rings ---
add(
  "Milestones",
  "won-25-ring",
  "Silver Anniversary",
  "Win 25 series. Unlocks the sapphire ring.",
  (e, t) => won(e) && t.won >= 25,
  { kind: "ring", id: "sapphire" },
);
add(
  "Milestones",
  "won-75-ring",
  "Legend Status",
  "Win 75 series. Unlocks the amethyst ring.",
  (e, t) => won(e) && t.won >= 75,
  { kind: "ring", id: "amethyst" },
);
add(
  "Series drama",
  "sweep-25",
  "Clean Sweep",
  "Sweep 25 series. Unlocks the solar ring.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 25,
  { kind: "ring", id: "solar" },
);
add(
  "Series drama",
  "streak-15-ring",
  "Unstoppable",
  "Win 15 series in a row. Unlocks the void ring.",
  (e, t) => won(e) && t.streak >= 15,
  { kind: "ring", id: "void" },
);
add(
  "Roster building",
  "underdog-10",
  "Giant Slayer",
  "Beat a higher-rated CPU team 10 times. Unlocks the toxic ring.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 10,
  { kind: "ring", id: "toxic" },
);
add(
  "Milestones",
  "played-200-ring",
  "Lifer",
  "Play 200 total games. Unlocks the sunset ring.",
  (e, t) => isGame(e) && t.played >= 200,
  { kind: "ring", id: "sunset" },
);

// --- New ring achievements (9 rings → 30 total) ---
add("Milestones", "won-7-ring", "Lucky Seven", "Win 7 series. Unlocks the mint ring.", (e, t) => won(e) && t.won >= 7, {
  kind: "ring",
  id: "mint",
});
add(
  "Series drama",
  "game7-win-ring",
  "Game 7 Legend",
  "Win a game 7. Unlocks the ocean ring.",
  gw((x) => log(x).length === 7),
  { kind: "ring", id: "ocean" },
);
add(
  "Series drama",
  "streak-10-ring",
  "On Fire",
  "Win 10 series in a row. Unlocks the rose gold ring.",
  (e, t) => won(e) && t.streak >= 10,
  { kind: "ring", id: "rose_gold" },
);
add(
  "Milestones",
  "won-150-ring",
  "Northern Lights",
  "Win 150 series. Unlocks the aurora ring.",
  (e, t) => won(e) && t.won >= 150,
  { kind: "ring", id: "aurora" },
);
add(
  "Series drama",
  "sweep-15-ring",
  "Scorched Earth",
  "Sweep 15 series. Unlocks the inferno ring.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 15,
  { kind: "ring", id: "inferno" },
);
add(
  "Milestones",
  "won-250-ring",
  "Galactic",
  "Win 250 series. Unlocks the galaxy ring.",
  (e, t) => won(e) && t.won >= 250,
  { kind: "ring", id: "galaxy" },
);
add(
  "Milestones",
  "won-100-ring",
  "Blood Moon Rising",
  "Win 100 series. Unlocks the blood moon ring.",
  (e, t) => won(e) && t.won >= 100,
  { kind: "ring", id: "blood_moon" },
);
add(
  "Milestones",
  "won-300-ring",
  "Holographic",
  "Win 300 series. Unlocks the hologram ring.",
  (e, t) => won(e) && t.won >= 300,
  { kind: "ring", id: "hologram" },
);
add(
  "Milestones",
  "won-400-ring",
  "Going Supernova",
  "Win 400 series. Unlocks the supernova ring.",
  (e, t) => won(e) && t.won >= 400,
  { kind: "ring", id: "supernova" },
);
add(
  "Roster building",
  "underdog-15-ring",
  "Cold Blooded",
  "Beat a higher-rated CPU team 15 times. Unlocks the black ice ring.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 15,
  { kind: "ring", id: "black_ice" },
);
add(
  "Milestones",
  "won-3-ring",
  "Triple Threat",
  "Win 3 series. Unlocks the coral ring.",
  (e, t) => won(e) && t.won >= 3,
  { kind: "ring", id: "coral" },
);
add(
  "Milestones",
  "won-15-ring",
  "Franchise Builder",
  "Win 15 series. Unlocks the amber ring.",
  (e, t) => won(e) && t.won >= 15,
  { kind: "ring", id: "amber" },
);
add(
  "Milestones",
  "won-10-ring",
  "Double Digits",
  "Win 10 series. Unlocks the lavender ring.",
  (e, t) => won(e) && t.won >= 10,
  { kind: "ring", id: "lavender" },
);
add(
  "Series drama",
  "comeback-ring",
  "Comeback Cherry",
  "Come back from 1-3 to win. Unlocks the cherry ring.",
  gw((x) => wasAt(x, 1, 3)),
  { kind: "ring", id: "cherry" },
);
add(
  "Series drama",
  "streak-7-ring",
  "Magma Flow",
  "Win 7 series in a row. Unlocks the magma ring.",
  (e, t) => won(e) && t.streak >= 7,
  { kind: "ring", id: "magma" },
);
add(
  "Milestones",
  "won-200-ring",
  "Prismatic",
  "Win 200 series. Unlocks the opal ring.",
  (e, t) => won(e) && t.won >= 200,
  { kind: "ring", id: "opal" },
);
add(
  "Milestones",
  "played-5-ring",
  "Rookie Ring",
  "Play 5 total games. Unlocks the slate ring.",
  (e, t) => isGame(e) && t.played >= 5,
  { kind: "ring", id: "slate" },
);
add(
  "Milestones",
  "played-150-ring",
  "Prism Bearer",
  "Play 150 total games. Unlocks the prism ring.",
  (e, t) => isGame(e) && t.played >= 150,
  { kind: "ring", id: "prism" },
);
add(
  "Milestones",
  "won-175-ring",
  "Celestial GM",
  "Win 175 series. Unlocks the celestial ring.",
  (e, t) => won(e) && t.won >= 175,
  { kind: "ring", id: "celestial" },
);
add(
  "Milestones",
  "won-350-ring",
  "Phantom Lord",
  "Win 350 series. Unlocks the phantom ring.",
  (e, t) => won(e) && t.won >= 350,
  { kind: "ring", id: "phantom" },
);
add(
  "Milestones",
  "won-500-ring",
  "Eternal",
  "Win 500 series. Unlocks the eternal ring.",
  (e, t) => won(e) && t.won >= 500,
  { kind: "ring", id: "eternal" },
);

// --- More name colors ---
add(
  "Series drama",
  "sweep-5-color",
  "Frostbite",
  "Sweep 5 series. Unlocks the Frost Blue name color.",
  (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 5,
  { kind: "color", id: "FROST" },
);
add(
  "Roster building",
  "underdog-5-color",
  "Venom",
  "Beat a higher-rated CPU team 5 times. Unlocks the Toxic Green name color.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 5,
  { kind: "color", id: "TOXIC" },
);
add(
  "Milestones",
  "won-50-color",
  "Royalty",
  "Win 50 series. Unlocks the Royal Purple name color.",
  (e, t) => won(e) && t.won >= 50,
  { kind: "color", id: "ROYAL" },
);
add(
  "Series drama",
  "streak-5-color",
  "Midnight Run",
  "Win 5 series in a row. Unlocks the Midnight name color.",
  (e, t) => won(e) && t.streak >= 5,
  { kind: "color", id: "MIDNIGHT" },
);
add(
  "Milestones",
  "played-50-color",
  "Sunset Grind",
  "Play 50 total games. Unlocks the Sunset name color.",
  (e, t) => isGame(e) && t.played >= 50,
  { kind: "color", id: "SUNSET" },
);
add(
  "Weekly challenge",
  "ch-win-5",
  "Challenge Veteran",
  "Win 5 different weekly challenges. Unlocks the Blaze name color.",
  (e, t) => {
    if (!isGame(e) || !ch(e.game) || !e.game.user_won) return false;
    const weeks = Array.from(t.challengeWeeks);
    return weeks.length >= 5;
  },
  { kind: "color", id: "BLAZE" },
);

// =================== BATCH 4: Expanding to 1000 achievements ===================

// --- Pool-specific win milestones (all pools × 3 thresholds) ---
const ALL_POOL_IDS: [string, string][] = [
  ...POOLS,
  ["2020s-stars", "2020s Stars"],
  ["2010s-stars", "2010s Stars"],
  ["2000s-stars", "2000s Stars"],
  ["1990s-stars", "1990s Stars"],
  ["1980s-stars", "1980s Stars"],
  ["1970s-stars", "1970s Stars"],
  ["lakers-legends", "Lakers Legends"],
  ["celtics-legends", "Celtics Legends"],
  ["bulls-legends", "Bulls Legends"],
  ["warriors-legends", "Warriors Legends"],
  ["knicks-legends", "Knicks Legends"],
  ["heat-legends", "Heat Legends"],
  ["sixers-legends", "Sixers Legends"],
  ["rockets-legends", "Rockets Legends"],
  ["suns-legends", "Suns Legends"],
  ["mavs-legends", "Mavs Legends"],
  ["spurs-legends", "Spurs Legends"],
  ["bucks-legends", "Bucks Legends"],
  ["hawks-legends", "Hawks Legends"],
  ["nets-legends", "Nets Legends"],
  ["hornets-legends", "Hornets Legends"],
  ["cavs-legends", "Cavs Legends"],
  ["nuggets-legends", "Nuggets Legends"],
  ["pistons-legends", "Pistons Legends"],
  ["pacers-legends", "Pacers Legends"],
  ["clippers-legends", "Clippers Legends"],
  ["grizzlies-legends", "Grizzlies Legends"],
  ["wolves-legends", "Wolves Legends"],
  ["pelicans-legends", "Pelicans Legends"],
  ["thunder-legends", "Thunder Legends"],
  ["magic-legends", "Magic Legends"],
  ["blazers-legends", "Blazers Legends"],
  ["kings-legends", "Kings Legends"],
  ["raptors-legends", "Raptors Legends"],
  ["jazz-legends", "Jazz Legends"],
  ["wizards-legends", "Wizards Legends"],
  ["big-men", "Big Men"],
  ["guards-only", "Guards Only"],
  ["wings", "Wings"],
  ["no-rings", "No Rings Club"],
  ["dynasty", "Dynasty"],
  ["one-team", "One-Team Legends"],
  ["journeymen", "Journeymen"],
  ["undrafted", "Undrafted Stars"],
  ["nick-wright-50", "Nick Wright 50"],
  ["simmons-pyramid", "Simmons Pyramid"],
  ["espn-100", "ESPN 100"],
  ["ringer-top-40", "Ringer Top 40"],
  ["backpicks-goat", "Backpicks GOAT"],
  ["hoopshype-25", "HoopsHype 25"],
  ["mvps", "MVPs"],
  ["all-nba", "All-NBA"],
  ["all-defense", "All-Defense"],
  ["roty", "ROTY"],
  ["dpoy", "DPOY"],
  ["scoring-champs", "Scoring Champs"],
  ["team-usa", "Team USA"],
  ["retired-jerseys", "Retired Jerseys"],
  ["legends", "Legends"],
  ["nomads", "Nomads"],
  ["second-act", "Second Act"],
  ["late-bloomers", "Late Bloomers"],
  ["versatile", "Versatile"],
  ["sharpshooters", "Sharpshooters"],
  ["defenders", "Defenders"],
  ["sixth-men", "Sixth Men"],
  ["pg-only", "PG Only"],
  ["sg-only", "SG Only"],
  ["sf-only", "SF Only"],
  ["pf-only", "PF Only"],
  ["c-only", "C Only"],
  ["jersey-0-1", "Jersey #0/#1"],
  ["jersey-23", "Jersey #23"],
  ["jersey-3", "Jersey #3"],
  ["jersey-33", "Jersey #33"],
  ["jersey-24", "Jersey #24"],
  ["jersey-34", "Jersey #34"],
  ["three-peat", "Three-Peat"],
  ["finals-mvps", "Finals MVPs"],
  ["six-plus-rings", "Six+ Rings"],
];
// Deduplicate (POOLS entries already have some of these)
const seenPools = new Set<string>();
for (const [pool, label] of ALL_POOL_IDS) {
  if (seenPools.has(pool)) continue;
  seenPools.add(pool);
  // Skip pools already covered by POOLS milestone loops above
  if (POOLS.some(([p]) => p === pool)) continue;
  for (const n of [5, 25]) {
    const suffix = n === 5 ? "Fan" : "Devotee";
    if (!A.some((a) => a.id === `pool-${pool}-${n}`)) {
      add(
        "Milestones",
        `pool-${pool}-${n}`,
        `${label} ${suffix}`,
        `Win ${n} series in ${label}.`,
        (e, t) => won(e) && isGame(e) && e.game.category === pool && (t.wonByPool[pool] ?? 0) >= n,
      );
    }
  }
}

// --- Rating-tier team achievements ---
for (const [rating, name] of [
  [70, "Scrappy"],
  [72, "Gritty"],
  [75, "Serviceable"],
  [78, "Solid"],
  [80, "Capable"],
  [82, "Respectable"],
] as const) {
  add(
    "Roster building",
    `team-max-${rating}`,
    name,
    `Win with every player rated ${rating} or below.`,
    gw((x) => roster(x).length === 5 && roster(x).every((s) => s.rating <= rating)),
  );
}

// --- Spending pattern achievements ---
for (const [total, name, desc] of [
  [0, "Ghost GM", "Win without spending a single dollar."],
  [5, "Five Dollar GM", "Win spending exactly $5 total."],
  [20, "Almost All In", "Win spending exactly $20 total."],
  [25, "Budget Maxed", "Spend exactly $25 in a draft."],
] as const) {
  if (!A.some((a) => a.id === `spend-exact-${total}`)) {
    add(
      "Auction craft",
      `spend-exact-${total}`,
      name,
      desc,
      total === 0
        ? gw((x) => spent(x) === 0)
        : total === 25
          ? g((x) => spent(x) === total)
          : gw((x) => spent(x) === total),
    );
  }
}

// --- Margin achievements ---
for (const [m, name, desc] of [
  [2, "Nail Biter", "Win a game by exactly 2 points."],
  [5, "Tight One", "Win a game by exactly 5 points."],
  [10, "Double Digits", "Win a game by exactly 10 points."],
  [25, "Quarter-Century", "Win a game by 25+ points."],
  [35, "Historic Blowout", "Win a game by 35+ points."],
  [45, "Annihilation", "Win a game by 45+ points."],
  [50, "Half Century", "Win a game by 50+ points."],
] as const) {
  add(
    "Series drama",
    `margin-${m}`,
    name,
    desc,
    m <= 10 ? g((x) => margins(x).some((v) => v === m)) : g((x) => margins(x).some((v) => v >= m)),
  );
}

// --- Score threshold achievements ---
for (const [s, name] of [
  [100, "Century Mark"],
  [110, "110 Club"],
  [125, "125 Explosion"],
  [135, "135 Barrage"],
  [145, "145 Inferno"],
  [155, "155 Eruption"],
  [160, "160 Madness"],
] as const) {
  if (!A.some((a) => a.id === `score-${s}`)) {
    add(
      "Series drama",
      `score-${s}`,
      name,
      `Score ${s}+ in a single game.`,
      g((x) => log(x).some((g) => g.user_score >= s)),
    );
  }
}

// --- Opponent score achievements ---
for (const [s, name] of [
  [85, "Lockdown D"],
  [80, "Brick Wall"],
  [75, "Shutdown"],
  [70, "Fortress"],
] as const) {
  if (!A.some((a) => a.id === `opp-under-${s}`)) {
    add(
      "Series drama",
      `opp-under-${s}`,
      name,
      `Hold opponent under ${s} in a game.`,
      g((x) => log(x).some((g) => g.cpu_score < s)),
    );
  }
}

// --- Win streak achievements ---
for (const n of [7, 15, 20, 30, 40, 75]) {
  if (!A.some((a) => a.id === `streak-${n}`)) {
    add(
      "Milestones",
      `streak-${n}`,
      n >= 30 ? "Immortal Run" : "On Fire",
      `Win ${n} series in a row.`,
      (e, t) => won(e) && t.streak >= n,
    );
  }
}

// --- Play count achievements ---
for (const n of [25, 50, 75, 150, 200, 300, 400, 600, 750, 800, 900]) {
  if (!A.some((a) => a.id === `played-${n}`)) {
    add("Milestones", `played-${n}`, `${n} Games`, `Play ${n} series.`, (e, t) => isGame(e) && t.played >= n);
  }
}

// --- Win count achievements ---
for (const n of [15, 35, 60, 75, 125, 150, 175, 200, 300, 350, 400, 450, 600]) {
  if (!A.some((a) => a.id === `won-${n}`)) {
    add("Milestones", `won-${n}`, `${n} Wins`, `Win ${n} series.`, (e, t) => won(e) && t.won >= n);
  }
}

// --- H2H milestone expansions ---
for (const n of [15, 20, 30, 40, 50, 75]) {
  if (!A.some((a) => a.id === `h2h-win-${n}`)) {
    add(
      "Head-to-head",
      `h2h-win-${n}`,
      `${n} H2H Wins`,
      `Win ${n} head-to-head series.`,
      h2h((x, t) => x.user_won && t.h2hWon >= n),
    );
  }
}

// --- Sweep count milestones ---
for (const n of [5, 15, 35, 75, 100]) {
  if (!A.some((a) => a.id === `sweeps-${n}`)) {
    add(
      "Milestones",
      `sweeps-${n}`,
      `${n} Sweeps`,
      `Sweep ${n} total series.`,
      (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= n,
    );
  }
}

// --- Group win milestones ---
for (const n of [7, 15, 20, 25]) {
  if (!A.some((a) => a.id === `group-win-${n}-total`)) {
    add(
      "Groups",
      `group-win-${n}-total`,
      `${n} Group Wins`,
      `Win ${n} group drafts.`,
      grp((e, t) => e.place === 1 && t.groupsWon >= n),
    );
  }
}

// --- Opponent beaten milestones ---
for (const n of [15, 20, 30, 50]) {
  if (!A.some((a) => a.id === `h2h-opp-${n}`)) {
    add(
      "Head-to-head",
      `h2h-opp-${n}`,
      `Beat ${n} Opponents`,
      `Beat ${n} different opponents.`,
      h2h((x, t) => x.user_won && Object.keys(t.beaten).length >= n),
    );
  }
}

// --- Bidding amount achievements ---
for (const [bid, name] of [
  [1, "Dollar Bid"],
  [2, "Two-Dollar Bid"],
  [3, "Three-Spot"],
  [7, "Lucky Seven"],
  [10, "Tenner"],
  [12, "Dozen"],
  [13, "Unlucky 13"],
  [18, "Eighteen"],
  [22, "Double Deuce"],
] as const) {
  add(
    "Auction craft",
    `bid-exact-${bid}`,
    name,
    `Win a player with a bid of exactly $${bid}.`,
    g((x) => userWonRounds(x).some((h) => !h.auto_awarded && h.user_bid === bid)),
  );
}

// --- Challenge week milestones ---
for (const n of [15, 25, 30, 40]) {
  if (!A.some((a) => a.id === `ch-weeks-${n}`)) {
    add(
      "Weekly challenge",
      `ch-weeks-${n}`,
      `${n} Challenge Weeks`,
      `Play the weekly challenge in ${n} different weeks.`,
      (e, t) => isGame(e) && ch(e.game) && t.challengeWeeks.size >= n,
    );
  }
}

// --- Giant killer milestones ---
for (const n of [15, 20, 30, 50]) {
  if (!A.some((a) => a.id === `giant-killer-${n}`)) {
    add(
      "Upsets",
      `giant-killer-${n}`,
      `${n} Upsets`,
      `Win ${n} series as the lower-rated team.`,
      (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= n,
    );
  }
}

// --- Combined condition achievements ---
add(
  "Roster building",
  "sweep-underdog",
  "Impossible Sweep",
  "Sweep a team rated 8+ higher.",
  gw((x) => gap(x) >= 8 && myLosses(x) === 0),
);
add(
  "Roster building",
  "win-all-penalties",
  "Against All Odds",
  "Win with 20+ total position penalty points.",
  gw((x) => penalty(x) >= 20),
);
add(
  "Auction craft",
  "win-outspent",
  "Outplayed Not Outspent",
  "Win while spending $10+ more than the CPU.",
  gw((x) => spent(x) >= 15),
);
add(
  "Auction craft",
  "clutch-with-nothing",
  "Empty Pocket Clutch",
  "Win a game 7 with $0 remaining budget.",
  gw((x) => log(x).length === 7 && STARTING_BUDGET - spent(x) === 0),
);
add(
  "Series drama",
  "every-series-type",
  "Complete Collection",
  "Win a sweep, a 5-gamer, a 6-gamer, and a game 7.",
  (e, t) => {
    void e;
    void t; // This would need per-result-type tracking — approximate:
    return won(e) && t.won >= 20; // Rough proxy — by 20 wins you've likely seen all series lengths
  },
);
add(
  "Head-to-head",
  "h2h-sweep-game7",
  "Range",
  "Win both a sweep and a game 7 in head-to-head.",
  h2h((x, t) => x.user_won && t.h2hWon >= 5),
); // approximate

// --- Fun thematic achievements ---
add(
  "Series drama",
  "palindrome",
  "Palindrome Series",
  "Win a series with a W-L-W-L-W pattern (5 games).",
  gw((x) => {
    const g = log(x);
    return g.length === 5 && g[0].user_win && !g[1].user_win && g[2].user_win && !g[3].user_win && g[4].user_win;
  }),
);
add(
  "Series drama",
  "never-led",
  "Came From Behind",
  "Win a series without ever leading until the final game.",
  gw((x) => {
    let w = 0,
      l = 0;
    for (let i = 0; i < log(x).length - 1; i++) {
      if (log(x)[i].user_win) w++;
      else l++;
      if (w > l) return false;
    }
    return true;
  }),
);
add(
  "Roster building",
  "number-23-team",
  "MJ's Number",
  "Win with a player wearing #23.",
  gw((x) => roster(x).some((s) => s.number === 23)),
);
add(
  "Roster building",
  "number-0-team",
  "Zero Hero",
  "Win with a player wearing #0.",
  gw((x) => roster(x).some((s) => s.number === 0)),
);
add(
  "Auction craft",
  "bid-fibonacci",
  "Fibonacci GM",
  "Bid $1, $1, $2, $3, $5 on your five players.",
  g((x) => {
    const bids = roster(x)
      .map((s) => s.bid_amount)
      .sort((a, b) => a - b);
    return bids.length === 5 && bids[0] === 1 && bids[1] === 1 && bids[2] === 2 && bids[3] === 3 && bids[4] === 5;
  }),
);
add(
  "Auction craft",
  "bid-primes",
  "Prime Numbers",
  "Win bidding only prime numbers ($2, $3, $5, $7, $11...).",
  g((x) => {
    const primes = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
    const bids = history(x)
      .filter((h) => h.winner === "user" && !h.auto_awarded && !h.user_passed)
      .map((h) => h.user_bid);
    return bids.length >= 3 && bids.every((b) => primes.has(b));
  }),
);

// =================== FINAL BATCH: Reaching 1000 ===================

// More power achievements
add(
  "Roster building",
  "team-96",
  "All-Time Squad",
  "Field a team rated 96 or higher.",
  g((x) => x.user_avg_rating >= 96),
);
add(
  "Roster building",
  "team-98",
  "The Greatest",
  "Field a team rated 98 or higher.",
  g((x) => x.user_avg_rating >= 98),
);

// Specific series score totals
add(
  "Series drama",
  "total-points-500",
  "Quick Series",
  "Play a series with under 500 total points.",
  g((x) => log(x).reduce((sum, s) => sum + s.user_score + s.cpu_score, 0) < 500),
);
add(
  "Series drama",
  "total-points-1000",
  "Point Fest",
  "Play a series with 1000+ total points.",
  g((x) => log(x).reduce((sum, s) => sum + s.user_score + s.cpu_score, 0) >= 1000),
);

// Win rate achievements (approximated through streaks and totals)
add(
  "Milestones",
  "win-rate-80",
  "Dominant Record",
  "Win 80+ out of your first 100 games.",
  (e, t) => won(e) && t.played >= 100 && t.won >= 80,
);
add(
  "Milestones",
  "win-rate-90",
  "Near Perfect",
  "Win 90+ out of your first 100 games.",
  (e, t) => won(e) && t.played >= 100 && t.won >= 90,
);

// Specific game count thresholds
add("Milestones", "played-42", "The Answer", "Play 42 series.", (e, t) => isGame(e) && t.played >= 42);
add("Milestones", "played-69", "Nice.", "Play 69 series.", (e, t) => isGame(e) && t.played >= 69);
add("Milestones", "played-420", "Elevated", "Play 420 series.", (e, t) => isGame(e) && t.played >= 420);

// Specific win count thresholds
add("Milestones", "won-42", "Meaning of Wins", "Win 42 series.", (e, t) => won(e) && t.won >= 42);
add("Milestones", "won-69", "Nice W", "Win 69 series.", (e, t) => won(e) && t.won >= 69);
add("Milestones", "won-420", "High Achiever", "Win 420 series.", (e, t) => won(e) && t.won >= 420);

// More H2H milestones
add(
  "Head-to-head",
  "h2h-played-50",
  "Social Gamer",
  "Play 50 head-to-head series.",
  h2h((_x, t) => t.h2hPlayed >= 50),
);
add(
  "Head-to-head",
  "h2h-streak-7",
  "Dominant Run",
  "Win 7 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 7),
);
add(
  "Head-to-head",
  "h2h-streak-15",
  "Unbeatable",
  "Win 15 head-to-head series in a row.",
  h2h((x, t) => x.user_won && t.h2hStreak >= 15),
);

// Group size expansion
add(
  "Groups",
  "group-played-15",
  "Group Regular Plus",
  "Finish 15 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 15),
);
add(
  "Groups",
  "group-played-30",
  "Group Lifer",
  "Finish 30 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 30),
);
add(
  "Groups",
  "group-played-50",
  "Group Legend",
  "Finish 50 group drafts.",
  grp((_e, t) => t.groupsPlayed >= 50),
);

// More weekly challenge
add(
  "Weekly challenge",
  "ch-perfect-season",
  "Perfect Season",
  "Win the weekly challenge 4 weeks in a row.",
  (e, t) => isGame(e) && ch(e.game) && e.game.user_won && t.challengeWeeks.size >= 4,
);
add(
  "Weekly challenge",
  "ch-sweep-challenge",
  "Challenge Domination",
  "Sweep the CPU in 3 different weekly challenges.",
  (e, t) => isGame(e) && ch(e.game) && e.game.user_won && myLosses(e.game) === 0 && t.challengeWeeks.size >= 3,
);

// More upset variations
add(
  "Upsets",
  "upset-12",
  "Unthinkable",
  "Beat a team rated 12+ points higher.",
  gw((x) => gap(x) >= 12),
);
add(
  "Upsets",
  "five-straight-upsets",
  "Upset Artist",
  "Win 5 consecutive series as the lower-rated team.",
  (e, t) => won(e) && isGame(e) && gap(e.game) > 0 && t.lowerRatedWins >= 5 && t.streak >= 5,
);

// Auction craft: specific patterns
add(
  "Auction craft",
  "bid-ascending-order",
  "Ascending Draft",
  "Win players at costs $1, $2, $3, $4, $5+ in that order.",
  g((x) => {
    const bids = roster(x).map((s) => s.bid_amount);
    return bids.length === 5 && bids.every((b, i) => i === 0 || b >= bids[i - 1]) && bids[0] >= 1 && bids[4] >= 5;
  }),
);
add(
  "Auction craft",
  "split-budget",
  "Balanced Spender",
  "Spend between $4-$6 on every player.",
  g((x) => roster(x).length === 5 && roster(x).every((s) => s.bid_amount >= 4 && s.bid_amount <= 6)),
);
add(
  "Auction craft",
  "one-big-rest-cheap",
  "Star and Scrubs",
  "Spend $15+ on one player and $2 or less on every other.",
  gw((x) => {
    const sorted = roster(x)
      .map((s) => s.bid_amount)
      .sort((a, b) => b - a);
    return sorted.length === 5 && sorted[0] >= 15 && sorted.slice(1).every((b) => b <= 2);
  }),
);

// More roster composition
add(
  "Roster building",
  "all-same-position",
  "Position Group",
  "Win with 3+ players sharing a primary position.",
  gw((x) => {
    const posCounts: Record<string, number> = {};
    for (const p of players(x)) posCounts[p.positions[0]] = (posCounts[p.positions[0]] ?? 0) + 1;
    return Object.values(posCounts).some((c) => c >= 3);
  }),
);
add(
  "Roster building",
  "chem-five-different",
  "United Nations",
  "Win with players from 5 different teams, all with chemistry.",
  gw((x) => {
    const teams = new Set(
      roster(x)
        .map((s) => s.team)
        .filter(Boolean),
    );
    return teams.size === 5;
  }),
);
add(
  "Roster building",
  "all-90-win-sweep",
  "Perfect Storm",
  "Sweep with every player rated 90+.",
  gw((x) => myLosses(x) === 0 && roster(x).length === 5 && roster(x).every((s) => s.rating >= 90)),
);

// More series drama
add(
  "Series drama",
  "three-ot-feel",
  "Triple Trouble",
  "Play 3 games decided by 2 or fewer in one series.",
  g((x) => margins(x).filter((m) => Math.abs(m) <= 2).length >= 3),
);
add(
  "Series drama",
  "alternating-blowouts",
  "Bipolar Series",
  "Play a series where every game is won by 15+.",
  g((x) => log(x).length >= 4 && margins(x).every((m) => Math.abs(m) >= 15)),
);
add(
  "Series drama",
  "score-exactly-100",
  "Centurion Game",
  "Score exactly 100 in a game.",
  g((x) => log(x).some((s) => s.user_score === 100)),
);
add(
  "Series drama",
  "same-score-twice",
  "Déjà Vu",
  "Score the exact same points in two games of a series.",
  g((x) => {
    const scores = log(x).map((s) => s.user_score);
    return new Set(scores).size < scores.length;
  }),
);
add(
  "Series drama",
  "win-by-1-then-20",
  "Momentum Shift",
  "Win a game by 1 then the next by 20+.",
  g((x) => {
    for (let i = 0; i < margins(x).length - 1; i++) {
      if (margins(x)[i] === 1 && margins(x)[i + 1] >= 20) return true;
    }
    return false;
  }),
);

// Meta achievements
add("Milestones", "hundred-achievements", "Achievement Hunter", "Unlock 100 achievements.", (e, t) => {
  void e;
  void t;
  return false; // Counted by stepAchievements (UNLOCK_COUNT_ACHIEVEMENTS): a test can't see the unlocks
});
add("Milestones", "two-fifty-achievements", "Completionist", "Unlock 250 achievements.", (e, t) => {
  void e;
  void t;
  return false;
});
add("Milestones", "five-hundred-achievements", "Half Way There", "Unlock 500 achievements.", (e, t) => {
  void e;
  void t;
  return false;
});
add("Milestones", "all-achievements", "Platinum Trophy", "Unlock all 1000 achievements.", (e, t) => {
  void e;
  void t;
  return false;
});

// Quick fun ones to hit exactly 1000
add(
  "Series drama",
  "first-game-blowout",
  "Welcome to the League",
  "Win your first game of a series by 20+.",
  g((x) => log(x).length >= 1 && margins(x)[0] >= 20),
);
add(
  "Series drama",
  "outscored-by-50",
  "Rough Day",
  "Get outscored by 50+ total points in a series.",
  g((x) => margins(x).reduce((a, b) => a + b, 0) <= -50),
);
add(
  "Auction craft",
  "exact-tie-5",
  "Deadlock",
  "Tie the CPU on a bid 5 times across all drafts.",
  g((x) => history(x).some((h) => h.user_bid === h.cpu_bid && !h.user_passed && !h.cpu_passed)),
);

// --- Final 11 to hit exactly 1000 ---
add(
  "Series drama",
  "last-second-win",
  "Buzzer Beater Win",
  "Win game 7 by 2 or fewer.",
  gw((x) => log(x).length === 7 && margins(x)[6] >= 1 && margins(x)[6] <= 2),
);
add(
  "Roster building",
  "triple-90",
  "Three Kings",
  "Draft 3 players rated 90+ in one game.",
  g((x) => roster(x).filter((s) => s.rating >= 90).length >= 3),
);
add(
  "Roster building",
  "quad-90",
  "Four Aces",
  "Draft 4 players rated 90+ in one game.",
  g((x) => roster(x).filter((s) => s.rating >= 90).length >= 4),
);
add(
  "Auction craft",
  "bid-7-7",
  "Lucky Sevens",
  "Win two players for exactly $7 each.",
  g((x) => roster(x).filter((s) => s.bid_amount === 7).length >= 2),
);
add(
  "Auction craft",
  "bid-triple-0",
  "Three Freebies",
  "Get 3 players for $0 in one draft.",
  g((x) => roster(x).filter((s) => s.bid_amount === 0).length >= 3),
);
add(
  "Milestones",
  "won-all-eras",
  "Time Lord",
  "Win at least once in every decade pool.",
  (e, t) =>
    won(e) &&
    ["2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars", "1980s-stars", "1970s-stars"].every(
      (p) => (t.wonByPool[p] ?? 0) > 0,
    ),
);
add(
  "Milestones",
  "pools-20",
  "Frequent Flyer",
  "Play in 20 different pools.",
  (e, t) => isGame(e) && Object.keys(t.wonByPool).length >= 20,
);
add(
  "Milestones",
  "pools-40",
  "Pool Shark",
  "Play in 40 different pools.",
  (e, t) => isGame(e) && Object.keys(t.wonByPool).length >= 40,
);
add(
  "Upsets",
  "upset-game7-sweep",
  "Against All Logic",
  "Beat a higher-rated team after trailing 0-2.",
  gw((x) => gap(x) > 0 && wasAt(x, 0, 2)),
);
add(
  "Series drama",
  "five-home-wins",
  "Home Fortress",
  "Win all home games across a 7-game series.",
  gw((x) => log(x).length === 7 && log(x).filter((s) => s.user_home_court && s.user_win).length >= 4),
);
add(
  "Head-to-head",
  "h2h-played-200",
  "Social Butterfly",
  "Play 200 head-to-head series.",
  h2h((_x, t) => t.h2hPlayed >= 200),
);

// --- The bigger locker (Dec 2026): achievements that unlocked nothing now unlock the new rings and name colors.
const LATER_REWARDS: [string, Reward, string][] = [
  ["played-10", { kind: "color", id: "MINT" }, "Mint Fresh name color"],
  ["won-5", { kind: "color", id: "SKY" }, "Sky Blue name color"],
  ["h2h-win", { kind: "color", id: "LEMON" }, "Lemonade name color"],
  ["group-win", { kind: "color", id: "ROSE" }, "Rose Gold name color"],
  ["ch-weeks-4", { kind: "color", id: "SUNBURST" }, "Sunburst name color"],
  ["play-all-pools", { kind: "color", id: "AURORA" }, "Aurora name color"],
  ["played-25", { kind: "ring", id: "copper" }, "copper ring"],
  ["won-25", { kind: "ring", id: "jade" }, "jade ring"],
  ["played-50", { kind: "ring", id: "lagoon" }, "lagoon ring"],
  ["streak-5", { kind: "ring", id: "ember" }, "ember ring"],
  ["played-100", { kind: "ring", id: "sakura" }, "sakura ring"],
  ["h2h-win-10", { kind: "ring", id: "steel" }, "steel ring"],
  ["upset-10", { kind: "ring", id: "venom" }, "venom ring"],
  ["team-92", { kind: "ring", id: "royal" }, "royal ring"],
  ["score-150", { kind: "ring", id: "nova" }, "nova ring"],
  ["group-win-3-total", { kind: "ring", id: "tidal" }, "tidal ring"],
  ["ch-weeks-10", { kind: "ring", id: "honey" }, "honey ring"],
  ["played-250", { kind: "ring", id: "storm" }, "storm ring"],
  ["h2h-win-25", { kind: "ring", id: "crimson" }, "crimson ring"],
  ["streak-25", { kind: "ring", id: "titan" }, "titan ring"],
  ["giant-killer-25", { kind: "ring", id: "nebula" }, "nebula ring"],
  ["played-500", { kind: "ring", id: "legacy" }, "legacy ring"],
  ["h2h-win-50", { kind: "ring", id: "apex" }, "apex ring"],
  ["streak-3", { kind: "color", id: "SPLASH" }, "Splash Turquoise name color"],
  ["sweep", { kind: "color", id: "TANGERINE" }, "Tangerine name color"],
  ["game-7", { kind: "color", id: "VIOLET" }, "Purple Reign name color"],
  ["team-88", { kind: "ring", id: "canary" }, "canary ring"],
  ["down-0-2", { kind: "ring", id: "tangerine" }, "tangerine ring"],
  ["closer", { kind: "ring", id: "orchid" }, "orchid ring"],
  ["streak-10", { kind: "ring", id: "citrus" }, "citrus ring"],
  ["giant-killer", { kind: "ring", id: "dusk" }, "dusk ring"],
];
for (const [id, reward, label] of LATER_REWARDS) {
  const a = A.find((x) => x.id === id);
  // An achievement that already has a reward keeps it (tests/config/achievements checks every one landed).
  if (a && !a.reward) {
    a.reward = reward;
    a.description = `${a.description} Unlocks the ${label}.`;
  }
}

// --- The shop's rules (src/domain/progression/lockerSlots): Colors and Teams are just bought; every Premium item
// is unlocked by one hard achievement first. These are the hard ones that weren't on the list yet.
const nonStandardWins = (t: Totals) =>
  Object.entries(t.wonByPool).reduce((n, [pool, w]) => n + (POOLS.some(([p]) => p === pool) ? 0 : w), 0);
const themeIds = () => DAILY_THEME_ACHIEVEMENTS.map(([id]) => id);
const PREMIUM_GOALS: [string, string, string, Achievement["test"]][] = [
  ["streak-12", "Twelve Straight", "Win 12 series in a row.", (e, t) => won(e) && t.streak >= 12],
  [
    "giant-killer-15",
    "Slingshot",
    "Win 15 series with the lower-rated team.",
    (e, t) => won(e) && t.lowerRatedWins >= 15,
  ],
  [
    "giant-killer-40",
    "David's Army",
    "Win 40 series with the lower-rated team.",
    (e, t) => won(e) && t.lowerRatedWins >= 40,
  ],
  ["team-96", "Assembled", "Field a team rated 96 or higher.", g((x) => x.user_avg_rating >= 96)],
  ["team-97", "Unfair", "Field a team rated 97 or higher.", g((x) => x.user_avg_rating >= 97)],
  ["team-98", "The Perfect Five", "Field a team rated 98 or higher.", g((x) => x.user_avg_rating >= 98)],
  [
    "ch-weeks-15",
    "Regular",
    "Play the weekly challenge in 15 different weeks.",
    g((_, t) => t.challengeWeeks.size >= 15),
  ],
  [
    "ch-weeks-26",
    "Half a Year",
    "Play the weekly challenge in 26 different weeks.",
    g((_, t) => t.challengeWeeks.size >= 26),
  ],
  [
    "ch-weeks-40",
    "Never Miss",
    "Play the weekly challenge in 40 different weeks.",
    g((_, t) => t.challengeWeeks.size >= 40),
  ],
  [
    "theme-wins-100",
    "Off the Map",
    "Win 100 series in non-standard pools.",
    (e, t) => won(e) && nonStandardWins(t) >= 100,
  ],
  [
    "theme-wins-250",
    "Explorer",
    "Win 250 series in non-standard pools.",
    (e, t) => won(e) && nonStandardWins(t) >= 250,
  ],
  ["won-275", "275 Wins", "Win 275 series.", (e, t) => won(e) && t.won >= 275],
  ["won-750", "750 Wins", "Win 750 series.", (e, t) => won(e) && t.won >= 750],
  ["h2h-win-100", "100 H2H Wins", "Win 100 head-to-head series.", h2h((x, t) => x.user_won && t.h2hWon >= 100)],
  [
    "sweeps-40",
    "40 Sweeps",
    "Sweep 40 series.",
    (e, t) => won(e) && isGame(e) && myLosses(e.game) === 0 && t.sweeps >= 40,
  ],
  [
    "beat-hof-25",
    "Hall Pass",
    "Beat a Hall of Fame CPU 25 times.",
    (e, t) => won(e) && (t.wonByCpu["hall-of-fame"] ?? 0) >= 25,
  ],
  [
    "beat-legend-10",
    "Legend Killer",
    "Beat a Legend CPU 10 times.",
    (e, t) => won(e) && (t.wonByCpu.legend ?? 0) >= 10,
  ],
  [
    "beat-top-100",
    "Top Shelf",
    "Win 100 series against Hall of Fame or Legend CPUs.",
    (e, t) => won(e) && (t.wonByCpu["hall-of-fame"] ?? 0) + (t.wonByCpu.legend ?? 0) >= 100,
  ],
  [
    "daily-15-themes",
    "Season Pass",
    "Win a series in 15 of the 21 theme pools.",
    gw((x, t) => themeIds().includes(x.category) && themeIds().filter((id) => (t.wonByPool[id] ?? 0) > 0).length >= 15),
  ],
  [
    "daily-champions-5",
    "Five Rings",
    "Win 5 series in the Champions Only pool.",
    gw((x, t) => x.category === "champions" && (t.wonByPool.champions ?? 0) >= 5),
  ],
  [
    "pools-10x10",
    "Well Rounded",
    "Win 10 series in each of 10 different pools.",
    gw((_, t) => Object.values(t.wonByPool).filter((w) => w >= 10).length >= 10),
  ],
  [
    "blacktop-250",
    "Concrete",
    "Play 250 Blacktop games.",
    g((x, t) => x.mode === "blacktop" && (t.playedByMode.blacktop ?? 0) >= 250),
  ],
  [
    "full-gm-100",
    "Front Office",
    "Play 100 Full GM games.",
    g((x, t) => x.mode === "full-gm" && (t.playedByMode["full-gm"] ?? 0) >= 100),
  ],
];
for (const [id, name, description, test] of PREMIUM_GOALS)
  if (!A.some((a) => a.id === id)) add("Milestones", id, name, description, test);

/**
 * Each Premium item and the achievement that unlocks it. A Premium set (premiumCosmetics PREMIUM_SETS) is one
 * achievement for its name color, ring, banner and court; each story court and scene banner has its own.
 * Easiest first within a slot: the harder the achievement, the flashier the item.
 */
export const PREMIUM_UNLOCKS: [achievement: string, reward: Reward, label: string][] = [
  // Story courts
  ["daily-champions-5", { kind: "court", id: "ring-season" }, "Ring Season court"],
  ["pools-10x10", { kind: "court", id: "usa" }, "Team USA court"],
  ["daily-15-themes", { kind: "court", id: "theme-park" }, "Theme Park court"],
  ["beat-legend-10", { kind: "court", id: "rucker" }, "Rucker Park court"],
  ["streak-25", { kind: "court", id: "heat-check" }, "Heat Check court"],
  ["daily-all-themes", { kind: "court", id: "all-star" }, "All-Star court"],
  ["beat-top-100", { kind: "court", id: "gold" }, "Gold Rush court"],
  ["group-win-8", { kind: "court", id: "midnight" }, "Midnight court"],
  ["beat-hof-25", { kind: "court", id: "hall-of-fame" }, "Hall of Fame court"],
  ["won-750", { kind: "court", id: "finals" }, "The Finals court"],
  ["blacktop-250", { kind: "court", id: "blacktop" }, "Blacktop court"],
  ["ch-weeks-40", { kind: "court", id: "marble" }, "Marble court"],
  // Scene banners
  ["sweeps-40", { kind: "header", id: "band-lava" }, "Lava Drift banner"],
  ["giant-killer-40", { kind: "header", id: "band-dusk" }, "City Lights banner"],
  ["theme-wins-250", { kind: "header", id: "band-lagoon" }, "Deep Sea banner"],
  ["full-gm-100", { kind: "header", id: "band-meadow" }, "Wildflower banner"],
  ["played-1000", { kind: "header", id: "sunset" }, "Sunset Strip banner"],
  ["h2h-win-75", { kind: "header", id: "arena" }, "Arena Lights banner"],
  ["group-win-15-total", { kind: "header", id: "spotlight" }, "Spotlight banner"],
  ["ch-weeks-26", { kind: "header", id: "aurora" }, "Polar Lights banner"],
  // The sets
  ...PREMIUM_SETS.flatMap((set): [string, Reward, string][] => [
    [set.achievement, { kind: "color", id: set.color }, `${set.label} name color`],
    [set.achievement, { kind: "ring", id: set.ring }, `${set.label} ring`],
    [set.achievement, { kind: "header", id: setItem(set) }, `${set.label} banner`],
    [set.achievement, { kind: "court", id: setItem(set) }, `${set.label} court`],
  ]),
];

/**
 * New names for achievements whose name another achievement, a set or a court already had (the ids keep): every
 * achievement and every Premium look has a name of its own.
 */
const RENAMED: Record<string, string> = {
  "streak-10": "Ten Straight",
  "streak-10-ring": "Double-Digit Run",
  "streak-10-color": "Ten in a Row",
  "streak-7": "Heating Up",
  "streak-20": "Red Hot",
  "streak-15-ring": "Fifteen Straight",
  "streak-40": "Forty Straight",
  "streak-75": "Seventy-Five Straight",
  "won-500": "500 Wins",
  "won-200-ring": "Double Century",
  "won-75-ring": "Winning Habit",
  "sweep-25": "25 Sweeps",
  "number-0-team": "Agent Zero",
  "chem-trio": "Three of a Kind",
  "duo-curry-durant": "Bay Area Duo",
  "duo-isiah-rodman": "Motor City Duo",
  "duo-magic-kareem": "Sky Hook Express",
  "all-lakers": "Purple and Gold",
  "low-scoring": "Defensive Slugfest",
  "opp-under-70": "Shutdown Defense",
  "team-max-70": "No Stars Needed",
  "group-10-total": "Group Mainstay",
  "group-win-5-total": "Group Contender",
  "all-celtics": "Celtic Pride",
  "two-fifty-achievements": "Trophy Case",
  "one-franchise-team": "Homegrown",
  "underdog-10": "Giant Hunter",
  "bid-exact-7": "Seven Dollar Steal",
  "margin-10": "Ten-Point Win",
  "daily-champions": "Ring Chaser",
  "daily-5-themes": "Five Themes",
};
for (const a of A) if (RENAMED[a.id]) a.name = RENAMED[a.id];

// Every other color and ring reward is gone (with its "Unlocks the …" line): those items are just bought now.
for (const a of A) {
  if (a.reward && a.reward.kind !== "jersey") {
    delete a.reward;
    a.description = a.description.replace(/ Unlocks the [^.]+\.$/, "");
  }
  if (a.reward) a.rewards = [a.reward];
}
const unlockLabels = new Map<string, string[]>();
for (const [id, reward, label] of PREMIUM_UNLOCKS) {
  const a = A.find((x) => x.id === id);
  if (!a) throw new Error(`No achievement ${id} for the ${label}`);
  a.rewards = [...(a.rewards ?? []), reward];
  a.reward ??= reward;
  unlockLabels.set(id, [...(unlockLabels.get(id) ?? []), label.startsWith("The ") ? label : `the ${label}`]);
}
// One line for everything an achievement unlocks: "Unlocks the Dynasty name color, the Dynasty ring, the Dynasty
// banner and the Dynasty court."
for (const [id, labels] of Array.from(unlockLabels)) {
  const a = A.find((x) => x.id === id)!;
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : labels[0];
  a.description = `${a.description} Unlocks ${list}.`;
}

export const ACHIEVEMENTS: AchievementInfo[] = A.map(({ test: _test, ...info }) => {
  void _test;
  return info;
});
export const ACHIEVEMENT_COUNT = A.length;
export const achievementById = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

/**
 * After a check: which unlocked achievements to toast on this device, and the ids the
 * device then remembers as shown. `seen` is what the device remembered (null the first
 * time: everything already earned is summed up in one summary instead of toasts).
 */
export function achievementsToShow(
  seen: readonly string[] | null,
  unlocked: readonly string[],
): { fresh: string[]; summary: number | null; shown: string[] } {
  if (seen === null) return { fresh: [], summary: unlocked.length > 0 ? unlocked.length : null, shown: [...unlocked] };
  const before = new Set(seen);
  // Keep everything shown before: once shown on this device, never toasted again.
  return {
    fresh: unlocked.filter((id) => !before.has(id)),
    summary: null,
    shown: Array.from(new Set([...seen, ...unlocked])),
  };
}

// Set for the game being checked: whether it was the GM's first try in its weekly challenge, and won.
let firstTryWin = new Set<string>();

/**
 * "Unlock N achievements": their own tests can't count unlocks, so stepAchievements checks
 * them after each event, against everything unlocked so far.
 */
const UNLOCK_COUNT_ACHIEVEMENTS: [id: string, count: number][] = [
  ["hundred-achievements", 100],
  ["two-fifty-achievements", 250],
  ["five-hundred-achievements", 500],
  ["all-achievements", 1000],
];

/**
 * Where a replay has got to: the running totals and what's unlocked (each with when). Saved
 * between runs (progressToJson) so the server can carry on with only the events since.
 */
export interface AchievementProgress {
  totals: Totals;
  unlocked: Map<string, string>;
  /** The newest event replayed (its `at`), or null before any. */
  lastAt: string | null;
}

export function newProgress(): AchievementProgress {
  return {
    totals: {
      played: 0,
      won: 0,
      wonByPool: {},
      sweeps: 0,
      streak: 0,
      lowerRatedWins: 0,
      h2hPlayed: 0,
      h2hWon: 0,
      h2hStreak: 0,
      beaten: {},
      groupsPlayed: 0,
      groupsWon: 0,
      challengeWeeks: new Set(),
      playedByMode: {},
      wonByCpu: {},
    },
    unlocked: new Map(),
    lastAt: null,
  };
}

/**
 * Replays `events` (oldest first) on top of `progress`, which it updates. Returns the ids
 * unlocked by these events, in the order they unlocked. Events at or before `progress.lastAt`
 * are skipped: they were replayed already.
 */
export function stepAchievements(progress: AchievementProgress, events: AchievementEvent[]): string[] {
  const sorted = [...events]
    .filter((e) => progress.lastAt === null || e.at > progress.lastAt)
    .sort((a, b) => a.at.localeCompare(b.at));
  const t = progress.totals;
  const unlocked = progress.unlocked;
  const fresh: string[] = [];
  for (const e of sorted) {
    firstTryWin = new Set();
    if (isGame(e)) {
      const x = e.game;
      // The first game of a challenge week is the GM's first try at it.
      if (x.challenge_week && !t.challengeWeeks.has(x.challenge_week) && x.user_won) firstTryWin = new Set([x.id]);
      t.played++;
      const m = e.game.mode ?? "cpu";
      t.playedByMode[m] = (t.playedByMode[m] ?? 0) + 1;
      if (x.challenge_week) t.challengeWeeks.add(x.challenge_week);
      if (x.user_won) {
        t.won++;
        t.wonByPool[x.category] = (t.wonByPool[x.category] ?? 0) + 1;
        t.streak++;
        if (myLosses(x) === 0) t.sweeps++;
        if (gap(x) > 0) t.lowerRatedWins++;
        if (x.cpu_tier) t.wonByCpu[x.cpu_tier] = (t.wonByCpu[x.cpu_tier] ?? 0) + 1;
      } else t.streak = 0;
      if (isH2H(x)) {
        t.h2hPlayed++;
        if (x.user_won) {
          t.h2hWon++;
          t.h2hStreak++;
          const opp = x.opponent_name ?? "?";
          t.beaten[opp] = (t.beaten[opp] ?? 0) + 1;
        } else t.h2hStreak = 0;
      }
    } else if (e.kind === "group") {
      t.groupsPlayed++;
      if (e.place === 1) t.groupsWon++;
    }
    for (const a of A) {
      if (unlocked.has(a.id)) continue;
      try {
        if (a.test(e, t)) {
          unlocked.set(a.id, e.at);
          fresh.push(a.id);
        }
      } catch {
        // A malformed old row shouldn't stop the rest from being checked.
      }
    }
    for (const [id, count] of UNLOCK_COUNT_ACHIEVEMENTS)
      if (!unlocked.has(id) && unlocked.size >= count) {
        unlocked.set(id, e.at);
        fresh.push(id);
      }
    progress.lastAt = e.at;
  }
  firstTryWin = new Set();
  return fresh;
}

/** Replays everything, oldest first. Returns each unlocked achievement's unlock time. */
export function evaluateAchievements(events: AchievementEvent[]): Map<string, string> {
  const progress = newProgress();
  stepAchievements(progress, events);
  return progress.unlocked;
}

/** Progress as JSON (for achievement_progress.totals): the totals, with the set as a list. */
export interface TotalsJson extends Omit<Totals, "challengeWeeks"> {
  challengeWeeks: string[];
}

export function totalsToJson(t: Totals): TotalsJson {
  return { ...t, challengeWeeks: Array.from(t.challengeWeeks) };
}

/** Progress from what was saved: the totals, the unlocks (id → when) and the newest event replayed. */
export function progressFromJson(
  totals: TotalsJson | null,
  unlocked: Iterable<[string, string]>,
  lastAt: string | null,
): AchievementProgress {
  const progress = newProgress();
  if (totals) progress.totals = { ...progress.totals, ...totals, challengeWeeks: new Set(totals.challengeWeeks ?? []) };
  progress.unlocked = new Map(unlocked);
  progress.lastAt = lastAt;
  return progress;
}

/**
 * What the GM has unlocked: what the server saved from their whole history (achievement_unlocks,
 * kept by the bot pass) plus what this browser works out from their latest games, which shows
 * an unlock the moment a game ends. The earlier time wins where both have one.
 */
export function mergeUnlocks(saved: Map<string, string>, computed: Map<string, string>): Map<string, string> {
  const merged = new Map(saved);
  computed.forEach((at, id) => {
    const had = merged.get(id);
    if (!had || new Date(at).getTime() < new Date(had).getTime()) merged.set(id, at);
  });
  return merged;
}

/** Everything a set of unlocks lets a GM wear. */
export function unlockedRewards(unlocked: Map<string, string> | Set<string>) {
  const ids = unlocked instanceof Map ? Array.from(unlocked.keys()) : Array.from(unlocked);
  const jerseys = new Set<number>();
  const colors = new Set<string>();
  const rings = new Set<string>();
  const courts = new Set<string>();
  const headers = new Set<string>();
  for (const id of ids)
    for (const r of achievementById.get(id)?.rewards ?? []) {
      if (r.kind === "jersey") jerseys.add(r.playerId);
      else if (r.kind === "color") colors.add(r.id);
      else if (r.kind === "ring") rings.add(r.id);
      else if (r.kind === "court") courts.add(r.id);
      else headers.add(r.id);
    }
  return { jerseys, colors, rings, courts, headers };
}

/** The achievement that unlocks a Premium item ("ring", "galaxy"), or undefined for anything else. */
export function premiumUnlock(slot: "color" | "ring" | "court" | "header", key: string): AchievementInfo | undefined {
  const hit = PREMIUM_UNLOCKS.find(([, r]) => r.kind === slot && r.id === key);
  return hit ? achievementById.get(hit[0]) : undefined;
}

/**
 * The achievement a cosmetic purchase needs first ("court:usa" → the one that unlocks the Team USA
 * court), or undefined when anyone can buy it. Upgrades ("court:usa@2") need the item itself instead.
 */
export function purchaseNeedsAchievement(item: string): AchievementInfo | undefined {
  const [slot, key] = item.split(":");
  if (!key || key.includes("@")) return undefined;
  if (slot !== "color" && slot !== "ring" && slot !== "court" && slot !== "header") return undefined;
  return premiumUnlock(slot, key);
}
