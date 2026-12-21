/**
 * The rated head-to-head game modes. One definition per mode — rules,
 * budget, pool size, team strength and series sim — shared by the match
 * server, the match screen, ratings, leaderboards and profiles, so they
 * always agree.
 *
 * Ratings are per mode, however the game was played (async, live, sealed
 * lists, round by round). The two group modes, Playoff Run and The Cut, are
 * rated too, by where each person finishes among the people in the group
 * (src/domain/pvp/groupRatings); RATING_BOARDS lists all seven.
 */
import { freshSteals } from "./steal";
import { oneManAdjust, oneManStrength } from "./oneManShow";
import { SNAKE_POOL_SIZE, snakeBoard, startSnakeDraft } from "./snakeDraft";
import { freshMulligans } from "./mulligan";
import { startCutDraft } from "./cutAndChoose";
import { withMarket } from "./stockMarket";
import { startTagging } from "./franchiseTag";
import { startPickAuction } from "./pickAuction";
import { LUX_HARD_CAP, LUX_SOFT_CAP, luxuryTax, luxuryTaxes, spentOn } from "./luxuryTax";
import { blacktopTeamStrength, BLACKTOP_BUDGET, BLACKTOP_POOL_SIZE, simulateBlacktopSeries } from "./blacktop";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, startNomination, type DraftState } from "@/domain/draft/draft";
import type { DraftRulesId } from "@/domain/draft/draftRules";
import { facilityFor, GM_BUDGET, GM_POOL_SIZE, gmTeamStrength, simulateGmSeries } from "./fullGm";
import { drawPool, getPool } from "@/domain/players/pools";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { random } from "@/domain/rng";
import { createPackageDraft, expandPackageRoster, PACKAGE_PAIRS } from "./packageDeal";
import { createGiveTakeDraft, GIVE_TAKE_PAIRS } from "./giveAndTake";
import { lockerRoomAdjust, lockerRoomBonuses, ownBonus } from "./lockerRoom";
import { withXFactor } from "./xfactor";
import { xfactorSeries } from "./xfactorSeries";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import { STARTING_BUDGET, type Roster, type Side } from "@/domain/types";

/**
 * Each kind of game has its own colour, so a mode's colour says what kind of
 * game it is: heads up amber (Standard and every 1v1 twist), solo rose, group
 * lime, puzzles violet. None borrows teal (online), red (your move, losses)
 * or the daily, weekly and monthly colours (green, sky, pink).
 */
export const KIND_COLORS = {
  "1v1": "#f59e0b",
  Solo: "#fb7185",
  Group: "#a3e635",
  Puzzle: "#a78bfa",
} as const;
export const STANDARD_MODE_COLOR = KIND_COLORS["1v1"];
/** The heads-up alternative modes: the same amber as Standard. */
export const ALT_MODE_COLOR = KIND_COLORS["1v1"];
export const SOLO_MODE_COLOR = KIND_COLORS.Solo;
export const GROUP_MODE_COLOR = KIND_COLORS.Group;
export const PUZZLE_MODE_COLOR = KIND_COLORS.Puzzle;

export type GameModeId =
  | "standard"
  | "blacktop"
  | "full-gm"
  | "deficit"
  | "mystery"
  | "nomination"
  | "sunk-cost"
  | "xfactor"
  | "second-price"
  | "open-book"
  | "luxury-tax"
  | "steal"
  | "bidding-war"
  | "package-deal"
  | "downhill"
  | "falling-price"
  | "one-man-show"
  | "snake-draft"
  | "mulligan"
  | "cut-and-choose"
  | "stock-market"
  | "franchise-tag"
  | "pick-auction"
  | "give-and-take"
  | "locker-room";

/** Sunk Cost: $50 each, since lost bids are spent too. */
export const SUNK_COST_BUDGET = 50;

export interface GameModeDef {
  id: GameModeId;
  name: string;
  emoji: string;
  /** Accent color, matching the home page tiles. */
  color: string;
  tagline: string;
  rules: DraftRulesId;
  /** Full starting budget for each side (Deficit cuts one side's). */
  budget: number;
  /** Players drawn into a match's pool; a pool must have at least this many. */
  poolSize: number;
  /** Sealed lists work for this mode (Mystery hides players, so it doesn't). */
  sealed: boolean;
  /** Playable head-to-head. (Mystery's hidden players are kept server-side; see src/domain/modes/mystery.) */
  available: boolean;
}

export const GAME_MODES: GameModeDef[] = [
  {
    id: "standard",
    name: "Standard",
    emoji: "⭐",
    color: STANDARD_MODE_COLOR,
    tagline: "5-man roster · $25 each",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "blacktop",
    name: "Blacktop",
    emoji: "🏀",
    color: ALT_MODE_COLOR,
    tagline: "3v3 · $15 · first to 21",
    rules: "blacktop",
    budget: BLACKTOP_BUDGET,
    poolSize: BLACKTOP_POOL_SIZE,
    sealed: true,
    available: true,
  },
  {
    id: "full-gm",
    name: "Full GM",
    emoji: "📋",
    color: ALT_MODE_COLOR,
    tagline: "13-man roster · $100",
    rules: "full-gm",
    budget: GM_BUDGET,
    poolSize: GM_POOL_SIZE,
    sealed: true,
    available: true,
  },
  {
    id: "deficit",
    name: "Deficit",
    emoji: "📉",
    color: ALT_MODE_COLOR,
    tagline: "Either GM (you or the CPU) may start $5–15 short · ratings count the gap",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "mystery",
    name: "Mystery",
    emoji: "🔍",
    color: ALT_MODE_COLOR,
    tagline: "Players hidden until they're won",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: false,
    available: true,
  },
  {
    id: "nomination",
    name: "Nomination",
    emoji: "🗣️",
    color: ALT_MODE_COLOR,
    tagline: "Take turns picking who's up for bid",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: false,
    available: true,
  },
  {
    id: "sunk-cost",
    name: "Sunk Cost",
    emoji: "💸",
    color: ALT_MODE_COLOR,
    tagline: "$50 · lose a bid, still pay it",
    rules: "standard",
    budget: SUNK_COST_BUDGET,
    poolSize: 10,
    sealed: false,
    available: true,
  },
  {
    id: "xfactor",
    name: "X-Factor",
    emoji: "✨",
    color: ALT_MODE_COLOR,
    tagline: "Every player has a trait that may swing a game",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "second-price",
    name: "Second Price",
    emoji: "🔖",
    color: ALT_MODE_COLOR,
    tagline: "Top bid wins, but pays the runner-up's bid",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "open-book",
    name: "Open Book",
    emoji: "👀",
    color: ALT_MODE_COLOR,
    tagline: "See the whole pool and its order up front · plan every bid",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    // Replaced by Give and Take (Dec 20 2026: it was Standard with the order shown); kept so games already made in it still show.
    available: false,
  },
  {
    id: "give-and-take",
    name: "Give and Take",
    emoji: "⚖️",
    color: ALT_MODE_COLOR,
    tagline: "Five pairs, one per position, random order · win the bid, get the better one; they get the other",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: GIVE_TAKE_PAIRS * 2,
    // Pairs, not players: a sealed list of player bids doesn't fit.
    sealed: false,
    available: true,
  },
  {
    id: "luxury-tax",
    name: "Luxury Tax",
    emoji: "💎",
    color: ALT_MODE_COLOR,
    tagline: "Spend past $25 up to $50 · every dollar over costs power, more each time",
    rules: "standard",
    budget: LUX_HARD_CAP,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "steal",
    name: "Steal",
    emoji: "🥷",
    color: ALT_MODE_COLOR,
    tagline: "Twice a draft, take a player they just won · free, and their money's gone",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: false,
    available: true,
  },
  {
    id: "package-deal",
    name: "Package Deal",
    emoji: "🔗",
    color: ALT_MODE_COLOR,
    tagline: "Players come up in pairs · one bid buys both · your worst one is cut",
    rules: "package",
    budget: STARTING_BUDGET,
    poolSize: PACKAGE_PAIRS * 2,
    sealed: false,
    available: true,
  },
  {
    id: "downhill",
    name: "Downhill",
    emoji: "⛷️",
    color: ALT_MODE_COLOR,
    tagline: "Every bid must be lower than your last one",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // Each bid is capped by the last one you won with, which a list written up front can't know.
    sealed: false,
    available: true,
  },
  {
    id: "one-man-show",
    name: "One-Man Show",
    emoji: "🎤",
    color: ALT_MODE_COLOR,
    tagline: "Your best player counts double, the rest half",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "snake-draft",
    name: "Snake Draft",
    emoji: "🐍",
    color: ALT_MODE_COLOR,
    tagline: `No money · ${SNAKE_POOL_SIZE} on the board · picks go 1-2-2-2-2-1`,
    rules: "standard",
    budget: 0,
    poolSize: SNAKE_POOL_SIZE,
    // Nobody bids, so there's no list to write.
    sealed: false,
    available: true,
  },
  {
    id: "mulligan",
    name: "Mulligan",
    emoji: "🔂",
    color: ALT_MODE_COLOR,
    tagline: "Lose a player you bid on, call a do-over: once a draft",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // A mulligan is called after a sale, which a list written up front can't do.
    sealed: false,
    // Replaced by Locker Room (Dec 20 2026: a small rule that changed little); kept so games already made in it still show.
    available: false,
  },
  {
    id: "locker-room",
    name: "Locker Room",
    emoji: "🚪",
    color: ALT_MODE_COLOR,
    tagline: "Duos, rivals, rings, eras and bargains add power · too many stars cost it",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    sealed: true,
    available: true,
  },
  {
    id: "cut-and-choose",
    name: "You Cut, I Choose",
    emoji: "🍰",
    color: ALT_MODE_COLOR,
    tagline: "No money · one GM splits ten into two teams, the other takes one",
    rules: "standard",
    budget: 0,
    poolSize: 10,
    // Nobody bids, so there's no list to write.
    sealed: false,
    // Replaced by Franchise Tag (Dec 8 2026); kept so games and matches already made in it still show.
    available: false,
  },
  {
    id: "franchise-tag",
    name: "Franchise Tag",
    emoji: "🏷️",
    color: ALT_MODE_COLOR,
    tagline: "Tag one player in secret: half price for you, double for them",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // The tags come first, a move each, which a list written up front can't make.
    sealed: false,
    // Replaced by Pick Auction (Dec 8 2026: everyone just tagged the best player); kept so games already made in it still show.
    available: false,
  },
  {
    id: "pick-auction",
    name: "Pick Auction",
    emoji: "👆",
    color: ALT_MODE_COLOR,
    tagline: "Bid for the next pick, not a player: the winner takes anyone left",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // Each pick is chosen after its round is won, which a list written up front can't do.
    sealed: false,
    available: true,
  },
  {
    id: "stock-market",
    name: "Stock Market",
    emoji: "📈",
    color: ALT_MODE_COLOR,
    tagline: "Ratings move after every sale · the series plays the closing ratings",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // The market moves after each sale, which a list written up front can't follow.
    sealed: false,
    available: true,
  },
  {
    id: "falling-price",
    name: "Falling Price",
    emoji: "⌛",
    color: ALT_MODE_COLOR,
    tagline: "The price ticks down live · first to grab him gets him",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // A live Dutch auction: head-to-head it's played live only (src/domain/modes/fallingPrice).
    sealed: false,
    available: true,
  },
  {
    id: "bidding-war",
    name: "Bidding War",
    emoji: "🔨",
    color: ALT_MODE_COLOR,
    tagline: "No blind bids · raise $1 at a time until someone drops out",
    rules: "standard",
    budget: STARTING_BUDGET,
    poolSize: 10,
    // An open ascending auction, turn by turn on a short clock: head-to-head it's played live only
    // (src/domain/modes/biddingWar).
    sealed: false,
    available: true,
  },
];

/** Modes played live only head-to-head (both GMs there at once). */
export const LIVE_ONLY_MODES: GameModeId[] = ["falling-price", "bidding-war"];

export const RATED_MODE_IDS = GAME_MODES.map((m) => m.id);

/** The group modes, rated by finishing place among the humans in the group. */
export const GROUP_RATED_MODES = [
  { id: "playoff-run", name: "Playoff Run", short: "Playoff", emoji: "🏆", color: SOLO_MODE_COLOR },
  { id: "gauntlet", name: "The Cut", short: "The Cut", emoji: "✂️", color: GROUP_MODE_COLOR },
  { id: "sealed-list", name: "Sealed List", short: "Sealed", emoji: "📝", color: GROUP_MODE_COLOR },
  { id: "read-the-room", name: "Read the Room", short: "Room", emoji: "🫂", color: GROUP_MODE_COLOR },
  { id: "tag-team", name: "Tag Team", short: "Tag Team", emoji: "🤝", color: GROUP_MODE_COLOR },
] as const;

/** The group modes with an Online lobby. */
export type GroupLobbyMode = "gauntlet" | "sealed-list" | "read-the-room" | "tag-team";

/** Modes played only against the CPU (none now: every 1v1 mode is played head-to-head too). */
export const CPU_RATED_MODES: readonly { id: string; name: string; short: string; emoji: string; color: string }[] = [];

/** Solo modes with their own rating: Gauntlet's rounds against each CPU level, and the daily Power Golf and Rescue Job. */
export const SOLO_RATED_MODES = [
  { id: "solo-gauntlet", name: "Gauntlet", short: "Gauntlet", emoji: "🔥", color: SOLO_MODE_COLOR },
  { id: "cinderella", name: "Cinderella", short: "Cinderella", emoji: "🪄", color: SOLO_MODE_COLOR },
  { id: "survivor", name: "Survivor", short: "Survivor", emoji: "⛺", color: SOLO_MODE_COLOR },
] as const;

/** Puzzles with a rating (src/domain/modes/perfectPuzzles, dailyRatings): you against each day's puzzle. */
export const PUZZLE_RATED_MODES = [
  { id: "perfect-team", name: "Perfect Team", short: "Perfect", emoji: "🧩", color: PUZZLE_MODE_COLOR },
  { id: "higher-lower", name: "Higher or Lower", short: "Hi/Lo", emoji: "↕️", color: PUZZLE_MODE_COLOR },
  { id: "beat-the-number", name: "Power Golf", short: "Golf", emoji: "⛳", color: PUZZLE_MODE_COLOR },
  { id: "rescue-job", name: "Rescue Job", short: "Rescue", emoji: "🛟", color: PUZZLE_MODE_COLOR },
] as const;

/** Short names for the rating boards, where a mode's full name is too long. */
const SHORT_NAMES: Partial<Record<GameModeId, string>> = {
  "second-price": "2nd Price",
  "package-deal": "Package",
  "bidding-war": "Bid War",
  "give-and-take": "Give & Take",
};

/** Every rating a player has: the 1v1 modes, the CPU-only modes, then the two group modes. Keys match ratings.format. */
export const RATING_BOARDS: { id: string; name: string; short: string; emoji: string; color: string }[] = [
  ...GAME_MODES.filter((m) => m.available).map((m) => ({
    id: m.id,
    name: m.name,
    short: SHORT_NAMES[m.id] ?? m.name,
    emoji: m.emoji,
    color: m.color,
  })),
  ...CPU_RATED_MODES,
  ...GROUP_RATED_MODES,
  ...SOLO_RATED_MODES,
  ...PUZZLE_RATED_MODES,
];

export function isGameMode(id: unknown): id is GameModeId {
  return typeof id === "string" && (RATED_MODE_IDS as string[]).includes(id);
}

export function gameMode(id: string | null | undefined): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

/** Deficit: the short side's budget, $10–20 (seeded, so the server and replays agree). */
export function deficitBudget(): number {
  return 10 + Math.floor(random("deficit-budget") * 11);
}

/**
 * Rating handicap for Deficit, in rating points per dollar of budget gap.
 * The side with less money counts as this much weaker for every dollar it's
 * short, so the bigger the gap, the more the short side gains for a win (and
 * the less it loses), and the less the full side gains for beating it.
 * Simulated drafts between equal CPUs put each dollar at ~12–32 points for
 * sharp play (and near 0 for beginners, who waste the extra money anyway).
 */
export const DEFICIT_ELO_PER_DOLLAR = 20;

/**
 * A head-to-head draft for a mode. Must run inside the match seed. In
 * Deficit a coin flip picks the side that starts short.
 */
export function createMatchDraft(modeId: GameModeId, category: string, xfactor = false): DraftState {
  const mode = gameMode(modeId);
  if (mode.id === "package-deal") {
    // Pairs stand in for players (src/domain/modes/packageDeal); both GMs are people.
    const draft = createPackageDraft(category, "starter");
    return { ...draft, mode: mode.id, economyBudget: mode.budget, humans: ["user", "cpu"] };
  }
  if (mode.id === "give-and-take") {
    // Pairs stand in for players here too (src/domain/modes/giveAndTake).
    return { ...createGiveTakeDraft(category, "starter"), economyBudget: mode.budget, humans: ["user", "cpu"] };
  }
  const pool =
    mode.id === "blacktop" || mode.id === "full-gm"
      ? [...getPool(category)].sort(() => random("pvp-pool") - 0.5).slice(0, mode.poolSize)
      : mode.id === "snake-draft"
        ? snakeBoard(drawPool(category), getPool(category))
        : drawPool(category);
  let userBudget = mode.budget;
  let cpuBudget = mode.budget;
  if (mode.id === "deficit") {
    const short = deficitBudget();
    if (random("deficit-side") < 0.5) userBudget = short;
    else cpuBudget = short;
  }
  const fresh = createModeDraft({
    category,
    pool,
    difficulty: "starter",
    rules: mode.rules,
    userBudget,
    cpuBudget,
    economyBudget: mode.budget,
    mode: mode.id,
  });
  // Nomination: a coin flip decides who puts the first player up. Snake Draft: who picks first.
  const draft =
    mode.id === "nomination"
      ? startNomination(fresh, random("nominate-first") < 0.5 ? "user" : "cpu")
      : mode.id === "snake-draft"
        ? startSnakeDraft(fresh, random("snake-first") < 0.5 ? "user" : "cpu")
        : mode.id === "cut-and-choose"
          ? startCutDraft(fresh, random("cut-first") < 0.5 ? "user" : "cpu")
          : fresh;
  const full: DraftState = {
    ...draft,
    humans: ["user", "cpu"],
    ...(mode.id === "sunk-cost" ? { allPay: true } : {}),
    ...(mode.id === "second-price" ? { secondPrice: true } : {}),
    // Luxury Tax: $50 each to the hard cap, but the money that counts is the $25 soft cap.
    ...(mode.id === "luxury-tax" ? { luxuryTax: true, economyBudget: LUX_SOFT_CAP } : {}),
    ...(mode.id === "steal" ? { steal: freshSteals() } : {}),
    ...(mode.id === "downhill" ? { downhill: { user: null, cpu: null } } : {}),
    ...(mode.id === "one-man-show" ? { oneManShow: true } : {}),
    ...(mode.id === "mulligan" ? { mulligan: freshMulligans() } : {}),
    ...(mode.id === "locker-room" ? { lockerRoom: true } : {}),
  };
  // Stock Market: the market opens on the board as dealt (opening ratings, first arrows).
  if (mode.id === "stock-market") return withMarket(full);
  // Franchise Tag: both GMs tag a player before the bidding.
  if (mode.id === "franchise-tag") return startTagging(full);
  // Pick Auction: the edge (ties) starts with a coin flip.
  if (mode.id === "pick-auction") return startPickAuction(full, random("pick-edge") < 0.5 ? "user" : "cpu");
  // X-Factor: every pool player gets a trait. Its own mode since Nov 25 2026;
  // `xfactor` is for matches from before, when it was a setting on any mode.
  return xfactor || mode.id === "xfactor" ? withXFactor(full) : full;
}

/**
 * A mode's draft against the CPU, for screens that play a mode through the
 * head-to-head setup (X-Factor). Same setup as head-to-head (in Deficit a coin flip picks who's short).
 * Must run inside the game's seed.
 */
export function createSoloModeDraft(
  modeId: GameModeId,
  category: string,
  difficulty: CpuDifficulty,
  xfactor = false,
): DraftState {
  return { ...createMatchDraft(modeId, category, xfactor), difficulty, humans: ["user"] };
}

/** Each side's starting budget, read back from a draft (for Deficit's handicap). */
export function startingBudgets(state: DraftState): Record<Side, number> {
  const spent = (side: Side) =>
    (side === "user" ? state.userRoster : state.cpuRoster).reduce((sum, e) => sum + (e?.paid ?? 0), 0);
  return { user: state.userBudget + spent("user"), cpu: state.cpuBudget + spent("cpu") };
}

/**
 * Team strength as the mode's sim sees it (chemistry, Full GM weights and facilities).
 * Package Deal needs the draft's `packages` to turn its pairs into the best five.
 */
export function modeStrength(
  modeId: GameModeId,
  roster: Roster,
  category: string,
  moneyLeft = 0,
  packages?: DraftState["packages"],
): number {
  const mode = gameMode(modeId);
  if (mode.id === "package-deal" && packages) {
    const five = expandPackageRoster({ packages, category }, roster).roster;
    return teamStrength(five) + chemistryBoost(five, category);
  }
  if (mode.id === "blacktop") return blacktopTeamStrength(roster, category);
  if (mode.id === "full-gm") return gmTeamStrength(roster, category) + facilityFor(moneyLeft).bonus;
  if (mode.id === "luxury-tax")
    return teamStrength(roster) + chemistryBoost(roster, category) - luxuryTax(spentOn(roster));
  if (mode.id === "one-man-show") return oneManStrength(roster) + chemistryBoost(roster, category);
  // Locker Room: its own bonuses (an opposing anchor comes off in the series: lockerRoomAdjust).
  if (mode.id === "locker-room")
    return teamStrength(roster) + chemistryBoost(roster, category) + ownBonus(lockerRoomBonuses(roster, category));
  return teamStrength(roster) + chemistryBoost(roster, category);
}

/** The series for a finished draft, by the mode's own sim. Must run inside the match seed. */
export function simulateMatchSeries(modeId: GameModeId, state: DraftState): SeriesResult {
  const mode = gameMode(modeId);
  if (state.xfactor) return xfactorSeries(state, `pvp-${mode.id}`);
  if (mode.id === "blacktop") {
    const bt = simulateBlacktopSeries(state.userRoster, state.cpuRoster, state.category, "pvp-bt");
    // One game on a neutral court, in the shared series shape.
    return { ...bt, games: bt.games.map((g) => ({ ...g, userHomeCourt: false })) };
  }
  if (mode.id === "full-gm") {
    return simulateGmSeries(state.userRoster, state.cpuRoster, "pvp-gm", state.category, {
      user: state.userBudget,
      cpu: state.cpuBudget,
    });
  }
  if (mode.id === "package-deal") {
    // Each side's three pairs become its best five (its weakest fit cut), as against the CPU.
    const user = expandPackageRoster(state, state.userRoster).roster;
    const cpu = expandPackageRoster(state, state.cpuRoster).roster;
    return simulateSeries(user, cpu, state.category, "pvp");
  }
  if (mode.id === "luxury-tax") {
    const tax = luxuryTaxes(state);
    return simulateSeries(state.userRoster, state.cpuRoster, state.category, "pvp", {
      adjust: { user: -tax.user, cpu: -tax.cpu },
    });
  }
  if (mode.id === "one-man-show") {
    return simulateSeries(state.userRoster, state.cpuRoster, state.category, "pvp", { adjust: oneManAdjust(state) });
  }
  if (mode.id === "locker-room") {
    return simulateSeries(state.userRoster, state.cpuRoster, state.category, "pvp", {
      adjust: lockerRoomAdjust(state),
    });
  }
  return simulateSeries(state.userRoster, state.cpuRoster, state.category, "pvp");
}

/** The game label in a series ("Game 3", or "The Game" for Blacktop's single game). */
export function seriesTitle(modeId: GameModeId): string {
  return modeId === "blacktop" ? "Game to 21" : "7-Game Series";
}
