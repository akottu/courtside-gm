/**
 * Modes are unlocked one from another, within their group on New game (Runs,
 * Heads up, Group; the daily puzzles are open to everyone). Standard is open
 * from the start. Every other mode goes on sale after MODE_UNLOCK_GAMES games
 * in the mode before it (its `after`), and then it's yours for coins: both,
 * like the pools. The first mode of Runs (Gauntlet) and of Group (The Cut)
 * go on sale after Standard games. Each sale opening is also an achievement
 * ("Modes" in src/domain/progression/achievements).
 *
 * A game in a mode counts wherever it was played: against the CPU (its saved
 * games) or online and in groups (its rating's games); a Gauntlet counts its
 * finished runs, not its rounds. Owned modes are kept in
 * profiles.purchased_cosmetics as "mode:<id>", which is also how the modes
 * people had open before each change of the rules were kept open for them.
 */

import { FAMILY_POOLS } from "@/domain/players/families";

export const MODE_UNLOCK_GAMES = 5;

export interface ModeUnlock {
  /** The mode's id on the Play page (The Cut is "group-gauntlet"). */
  id: string;
  name: string;
  /** The mode whose games put it on sale; null for Standard. */
  after: string | null;
  /** Coins to buy it once it's on sale. */
  cost: number;
  /** games.mode of its games against the CPU, and its rating's format (null: none to count). */
  savedMode: string | null;
  format: string | null;
}

const TIER_COST = [0, 300, 600, 1000, 1500];

const mode = (
  id: string,
  name: string,
  after: string | null,
  tier: number,
  count: { savedMode: string | null; format: string | null } = {
    savedMode: id === "standard" ? "cpu" : id,
    format: id,
  },
): ModeUnlock => ({ id, name, after, cost: TIER_COST[tier], ...count });

/** The ladder, by New game's groups. */
export const MODE_UNLOCKS: ModeUnlock[] = [
  mode("standard", "Standard", null, 0),
  // Heads up: from Standard
  mode("blacktop", "Blacktop", "standard", 1),
  mode("mystery", "Mystery", "standard", 1),
  mode("deficit", "Deficit", "standard", 1),
  mode("full-gm", "Full GM", "blacktop", 2),
  mode("nomination", "Nomination", "mystery", 2),
  mode("give-and-take", "Give and Take", "mystery", 2),
  mode("one-man-show", "One-Man Show", "blacktop", 2),
  mode("sunk-cost", "Sunk Cost", "deficit", 2),
  mode("locker-room", "Locker Room", "deficit", 2),
  mode("xfactor", "X-Factor", "full-gm", 3),
  mode("second-price", "Second Price", "nomination", 3),
  mode("snake-draft", "Snake Draft", "nomination", 3),
  mode("pick-auction", "Pick Auction", "nomination", 3),
  mode("falling-price", "Falling Price", "sunk-cost", 3),
  mode("luxury-tax", "Luxury Tax", "sunk-cost", 3),
  mode("stock-market", "Stock Market", "locker-room", 3),
  mode("package-deal", "Package Deal", "falling-price", 4),
  mode("downhill", "Downhill", "falling-price", 4),
  mode("steal", "Steal", "second-price", 4),
  mode("bidding-war", "Bidding War", "falling-price", 4),
  // Runs: Gauntlet from Standard; a Gauntlet counts its finished runs (ModePlays.gauntletRuns).
  mode("gauntlet", "Gauntlet", "standard", 2, { savedMode: null, format: null }),
  mode("playoff-run", "Playoff Run", "gauntlet", 3),
  mode("cinderella", "Cinderella", "gauntlet", 3),
  mode("survivor", "Survivor", "playoff-run", 4),
  // Group: The Cut from Standard; its games are its rating's ("gauntlet", the group one).
  mode("group-gauntlet", "The Cut", "standard", 2, { savedMode: null, format: "gauntlet" }),
  mode("sealed-list", "Sealed List", "group-gauntlet", 3),
  mode("read-the-room", "Read the Room", "sealed-list", 4),
  mode("tag-team", "Tag Team", "sealed-list", 4),
];

/**
 * Each mode's `after` before December 10, 2026, when a mode still opened by
 * play alone and Runs and Group opened from Heads up modes. Kept to keep open
 * what people had opened by then (src/server/modeUnlocks keepEarnedModes) and
 * for the Modes achievements, which are about playing and didn't move.
 */
export const LEGACY_AFTER: Record<string, string> = {
  blacktop: "standard",
  mystery: "standard",
  deficit: "standard",
  "full-gm": "blacktop",
  gauntlet: "blacktop",
  nomination: "mystery",
  "give-and-take": "mystery",
  "one-man-show": "blacktop",
  "sunk-cost": "deficit",
  "locker-room": "deficit",
  xfactor: "full-gm",
  "playoff-run": "gauntlet",
  cinderella: "gauntlet",
  "second-price": "nomination",
  "sealed-list": "nomination",
  "snake-draft": "nomination",
  "pick-auction": "nomination",
  "read-the-room": "sealed-list",
  "tag-team": "sealed-list",
  "falling-price": "sunk-cost",
  "luxury-tax": "sunk-cost",
  "stock-market": "locker-room",
  "group-gauntlet": "playoff-run",
  survivor: "playoff-run",
  "package-deal": "falling-price",
  downhill: "falling-price",
  steal: "second-price",
  "bidding-war": "falling-price",
};

const BY_ID = new Map(MODE_UNLOCKS.map((m) => [m.id, m]));
export const modeUnlock = (id: string) => BY_ID.get(id);
/**
 * A pool always played in one mode opens that mode for anyone: family pools
 * (brothers, fathers and sons) are drafted as package deals.
 */
export function poolOpensMode(mode: string, category: string | null): boolean {
  return mode === "package-deal" && category !== null && FAMILY_POOLS.has(category);
}
/** What a mode's plays are called: a Gauntlet's are runs, every other mode's games ("5 Gauntlet runs"). */
export const playsWord = (id: string | null, n: number) =>
  id === "gauntlet" ? (n === 1 ? "run" : "runs") : n === 1 ? "game" : "games";

/** The purchased_cosmetics item for owning a mode. */
export const modeItem = (id: string) => `mode:${id}`;

/**
 * Modes that took another's place: owning the old one (bought, or kept from
 * before) owns the new one, so nobody loses a mode they paid for.
 */
export const REPLACED_MODES: Record<string, string> = {
  "give-and-take": "open-book",
  "locker-room": "mulligan",
};

/** Whether `owned` (purchased_cosmetics) owns a mode, directly or through the mode it replaced. */
export function ownsMode(owned: ReadonlySet<string>, id: string): boolean {
  const old = REPLACED_MODES[id];
  return owned.has(modeItem(id)) || (old !== undefined && owned.has(modeItem(old)));
}

/** What a player has played, from their saved games (by games.mode) and ratings (by format). */
export interface ModePlays {
  saved: Record<string, number>;
  rated: Record<string, number>;
  /** Finished solo Gauntlet runs: each ends with its one lost series. */
  gauntletRuns?: number;
}

export interface ModeStatus {
  id: string;
  name: string;
  after: string | null;
  afterName: string | null;
  cost: number;
  unlocked: boolean;
  /** How it's open: free (Standard) or owned (bought, or kept from before); null while locked. */
  via: "free" | "owned" | null;
  /** On sale: enough games in the mode before it (always, for an open mode). */
  forSale: boolean;
  /** Games played in the mode before it (capped at MODE_UNLOCK_GAMES). */
  progress: number;
  /** Games played in this mode. */
  played: number;
}

/** Games played in a mode: whichever of its CPU games or rated games is more; a Gauntlet's finished runs. */
export function playsIn(plays: ModePlays, m: ModeUnlock | undefined): number {
  if (!m) return 0;
  if (m.id === "gauntlet") return plays.gauntletRuns ?? 0;
  return Math.max(m.savedMode ? (plays.saved[m.savedMode] ?? 0) : 0, m.format ? (plays.rated[m.format] ?? 0) : 0);
}

/** Every mode's status for a player. `owned`: their purchased_cosmetics. */
export function modeStatuses(plays: ModePlays, owned: readonly string[]): ModeStatus[] {
  const have = new Set(owned);
  return MODE_UNLOCKS.map((m) => {
    const parent = m.after ? BY_ID.get(m.after) : undefined;
    const progress = Math.min(MODE_UNLOCK_GAMES, playsIn(plays, parent));
    const via: ModeStatus["via"] = !m.after ? "free" : ownsMode(have, m.id) ? "owned" : null;
    return {
      id: m.id,
      name: m.name,
      after: m.after,
      afterName: parent?.name ?? null,
      cost: m.cost,
      unlocked: via !== null,
      via,
      forSale: via !== null || progress >= MODE_UNLOCK_GAMES,
      progress,
      played: playsIn(plays, m),
    };
  });
}

/**
 * Games in a mode as the rules before December 10, 2026 counted them: its CPU
 * games or its rated games under its own id, whichever is more (Standard's CPU
 * games are "cpu"; The Cut's games didn't count).
 */
function legacyPlaysIn(plays: ModePlays, id: string): number {
  if (id === "group-gauntlet") return 0;
  return Math.max(plays.saved[id === "standard" ? "cpu" : id] ?? 0, plays.rated[id] ?? 0);
}

/**
 * When modes started costing coins as well as games. Accounts made before it
 * keep the modes they'd opened by play by then (modesOpenedByPlayBefore);
 * accounts made after it start under the new rules.
 */
export const MODES_COST_COINS_FROM = "2026-12-10T06:00:00Z";

/** The modes a player had opened by play under the rules before December 10, 2026, to keep open for them. */
export function modesOpenedByPlayBefore(plays: ModePlays): string[] {
  return MODE_UNLOCKS.filter(
    (m) => LEGACY_AFTER[m.id] && legacyPlaysIn(plays, LEGACY_AFTER[m.id]) >= MODE_UNLOCK_GAMES,
  ).map((m) => m.id);
}

/** Whether a mode is open, from statuses. Unknown modes (not on the ladder) are open. */
export function isModeOpen(statuses: readonly ModeStatus[], id: string): boolean {
  const s = statuses.find((x) => x.id === id);
  return !s || s.unlocked;
}

/** The modes a player had played before unlocking came in, to keep open for them. */
export function modesPlayedBefore(plays: ModePlays): string[] {
  return MODE_UNLOCKS.filter((m) => m.after && playsIn(plays, m) > 0).map((m) => m.id);
}

/** A mode for a bot to play: the one asked for if it's open, otherwise the nearest open one before it. */
export function openModeFor(statuses: readonly ModeStatus[], id: string): string {
  let at: string | null = id;
  while (at && !isModeOpen(statuses, at)) at = BY_ID.get(at)?.after ?? null;
  return at ?? "standard";
}
