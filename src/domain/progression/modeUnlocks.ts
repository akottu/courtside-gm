/**
 * Modes are unlocked one from another. Standard is open from the start;
 * every other mode opens after MODE_UNLOCK_GAMES games in the mode before it
 * (its `after`), or can be bought outright with coins. Each opening is also
 * an achievement ("Modes" in src/domain/progression/achievements).
 *
 * A game in a mode counts wherever it was played: against the CPU (its saved
 * games) or online and in groups (its rating's games). Bought modes are kept
 * in profiles.purchased_cosmetics as "mode:<id>", which is also how the modes
 * people had already played before this came in were kept open for them.
 */

import { FAMILY_POOLS } from "@/domain/players/families";

export const MODE_UNLOCK_GAMES = 5;

export interface ModeUnlock {
  /** The mode's id on the Play page (The Cut is "group-gauntlet"). */
  id: string;
  name: string;
  /** The mode it opens from; null for Standard. */
  after: string | null;
  /** Coins to buy it outright. */
  cost: number;
  /** games.mode of its games against the CPU, and its rating's format (null: none to count). */
  savedMode: string | null;
  format: string | null;
}

const TIER_COST = [0, 300, 600, 1000, 1500];

const mode = (id: string, name: string, after: string | null, tier: number, counted = true): ModeUnlock => ({
  id,
  name,
  after,
  cost: TIER_COST[tier],
  savedMode: counted ? (id === "standard" ? "cpu" : id) : null,
  format: counted ? id : null,
});

/** The ladder, in the order the Modes tab shows it. */
export const MODE_UNLOCKS: ModeUnlock[] = [
  mode("standard", "Standard", null, 0),
  // Tier 1: from Standard
  mode("blacktop", "Blacktop", "standard", 1),
  mode("mystery", "Mystery", "standard", 1),
  mode("deficit", "Deficit", "standard", 1),
  // Tier 2
  mode("full-gm", "Full GM", "blacktop", 2),
  mode("gauntlet", "Gauntlet", "blacktop", 2),
  mode("nomination", "Nomination", "mystery", 2),
  mode("open-book", "Open Book", "mystery", 2),
  mode("one-man-show", "One-Man Show", "blacktop", 2),
  mode("sunk-cost", "Sunk Cost", "deficit", 2),
  mode("mulligan", "Mulligan", "deficit", 2),
  // Tier 3
  mode("xfactor", "X-Factor", "full-gm", 3),
  mode("playoff-run", "Playoff Run", "gauntlet", 3),
  mode("cinderella", "Cinderella", "gauntlet", 3),
  mode("second-price", "Second Price", "nomination", 3),
  mode("sealed-list", "Sealed List", "nomination", 3),
  mode("snake-draft", "Snake Draft", "nomination", 3),
  mode("cut-and-choose", "You Cut, I Choose", "snake-draft", 4),
  mode("read-the-room", "Read the Room", "sealed-list", 4),
  mode("tag-team", "Tag Team", "sealed-list", 4),
  mode("falling-price", "Falling Price", "sunk-cost", 3),
  mode("luxury-tax", "Luxury Tax", "sunk-cost", 3),
  mode("stock-market", "Stock Market", "mulligan", 3),
  // Tier 4
  mode("group-gauntlet", "The Cut", "playoff-run", 4, false),
  mode("survivor", "Survivor", "playoff-run", 4),
  mode("package-deal", "Package Deal", "falling-price", 4),
  mode("downhill", "Downhill", "falling-price", 4),
  mode("steal", "Steal", "second-price", 4),
  mode("bidding-war", "Bidding War", "falling-price", 4),
];

const BY_ID = new Map(MODE_UNLOCKS.map((m) => [m.id, m]));
export const modeUnlock = (id: string) => BY_ID.get(id);
/**
 * A pool always played in one mode opens that mode for anyone: family pools
 * (brothers, fathers and sons) are drafted as package deals.
 */
export function poolOpensMode(mode: string, category: string | null): boolean {
  return mode === "package-deal" && category !== null && FAMILY_POOLS.has(category);
}
/** The purchased_cosmetics item for owning a mode. */
export const modeItem = (id: string) => `mode:${id}`;

/** What a player has played, from their saved games (by games.mode) and ratings (by format). */
export interface ModePlays {
  saved: Record<string, number>;
  rated: Record<string, number>;
}

export interface ModeStatus {
  id: string;
  name: string;
  after: string | null;
  afterName: string | null;
  cost: number;
  unlocked: boolean;
  /** How it's open: free (Standard), played (the mode before it), owned (bought or kept from before). */
  via: "free" | "played" | "owned" | null;
  /** Games played in the mode before it (capped at MODE_UNLOCK_GAMES). */
  progress: number;
  /** Games played in this mode. */
  played: number;
}

/** Games played in a mode: whichever of its CPU games or rated games is more. */
export function playsIn(plays: ModePlays, m: ModeUnlock | undefined): number {
  if (!m) return 0;
  return Math.max(m.savedMode ? (plays.saved[m.savedMode] ?? 0) : 0, m.format ? (plays.rated[m.format] ?? 0) : 0);
}

/** Every mode's status for a player. `owned`: their purchased_cosmetics. */
export function modeStatuses(plays: ModePlays, owned: readonly string[]): ModeStatus[] {
  const have = new Set(owned);
  return MODE_UNLOCKS.map((m) => {
    const parent = m.after ? BY_ID.get(m.after) : undefined;
    const progress = Math.min(MODE_UNLOCK_GAMES, playsIn(plays, parent));
    const via: ModeStatus["via"] = !m.after
      ? "free"
      : have.has(modeItem(m.id))
        ? "owned"
        : progress >= MODE_UNLOCK_GAMES
          ? "played"
          : null;
    return {
      id: m.id,
      name: m.name,
      after: m.after,
      afterName: parent?.name ?? null,
      cost: m.cost,
      unlocked: via !== null,
      via,
      progress,
      played: playsIn(plays, m),
    };
  });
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
