/**
 * Pool unlock progression system.
 *
 * Each pool has its own thematic unlock condition:
 * - Team pools: win with 3 players from that team
 * - Category pools: win with 3 players from that category
 * - Era pools: win a certain number of games
 * - Ultimate pools: high win counts (100, 250)
 *
 * Once unlocked, pools still require coin purchase to play.
 */

import { CATEGORIES } from "./categories";
import { THEMES } from "./dailyThemes";
import playersData from "@/data/players.json";
import spaceJamPool from "@/data/pools/space-jam.json";
import spaceJam2Pool from "@/data/pools/space-jam-2.json";
import uncleDrewPool from "@/data/pools/uncle-drew.json";
import likeMikePool from "@/data/pools/like-mike.json";
import hustlePool from "@/data/pools/hustle.json";
import blueChipsPool from "@/data/pools/blue-chips.json";
import theAnalystsPool from "@/data/pools/the-analysts.json";
import sneakerIconsPool from "@/data/pools/sneaker-icons.json";
import playersWhoRapPool from "@/data/pools/players-who-rap.json";
import dunkContestPool from "@/data/pools/dunk-contest.json";
import twoKCoversPool from "@/data/pools/2k-covers.json";
import nbaBrothersPool from "@/data/pools/nba-brothers.json";
import nbaDadsAndSonsPool from "@/data/pools/nba-dads-and-sons.json";
import leftHandedPool from "@/data/pools/left-handed.json";
import underSixFeetPool from "@/data/pools/under-six-feet.json";
import oneAndDonePool from "@/data/pools/one-and-done.json";
import type { Player } from "./types";

const ALL_PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));

// ── Unlock condition types ─────────────────────────────────────────

export interface PoolUnlockCondition {
  poolId: string;
  /** Human-readable description of how to unlock. */
  description: string;
  /** Coin cost to purchase after unlocking. */
  cost: number;
  /** Check if condition is met. Takes wins count + roster player IDs from a winning game. */
  checkWin?: (playerIds: number[]) => boolean;
  /** Some conditions are purely win-count based. */
  winsRequired?: number;
}

/** Team name mapping for team-legends pools. */
const TEAM_POOL_MAP: Record<string, string> = {
  "lakers-legends": "Lakers",
  "celtics-legends": "Celtics",
  "bulls-legends": "Bulls",
  "warriors-legends": "Warriors",
  "knicks-legends": "Knicks",
  "heat-legends": "Heat",
  "sixers-legends": "76ers",
  "rockets-legends": "Rockets",
  "suns-legends": "Suns",
  "mavs-legends": "Mavericks",
  "spurs-legends": "Spurs",
  "bucks-legends": "Bucks",
};

// (Category-based checks replaced with accolades/property-based checks below)

/** Jersey pools: unlock by winning with a player wearing that number. */
const JERSEY_POOL_MAP: Record<string, number[]> = {
  "jersey-0": [0],
  "jersey-1": [1],
  "jersey-3": [3],
  "jersey-5": [5],
  "jersey-7": [7],
  "jersey-11": [11],
  "jersey-13": [13],
  "jersey-21": [21],
  "jersey-23": [23],
  "jersey-24": [24],
  "jersey-33": [33],
  "jersey-34": [34],
};

/** Helper: count how many roster players belong to a team (in their teams array). */
function countFromTeam(playerIds: number[], teamName: string): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.teams.includes(teamName);
  }).length;
}

/** Helper: count how many roster players are in a category. */
function countInCategory(playerIds: number[], category: string): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.categories.includes(category);
  }).length;
}

/** Helper: count players whose accolades match a pattern. */
function countByAccolade(playerIds: number[], pattern: RegExp): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.accolades.some((a) => pattern.test(a));
  }).length;
}

/** Helper: count players matching a predicate on the Player object. */
function countByProp(playerIds: number[], test: (p: import("./types").Player) => boolean): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && test(p);
  }).length;
}

/** Helper: check if any roster player wears one of the given numbers. */
function hasJerseyNumber(playerIds: number[], numbers: number[]): boolean {
  return playerIds.some((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && numbers.includes(p.number);
  });
}

/**
 * Player IDs in a themed pool, read straight from its data file (importing
 * lib/pools here would be circular).
 */
const POOL_MEMBERS: Record<string, Set<number>> = {
  "space-jam": new Set((spaceJamPool as { playerId: number }[]).map((e) => e.playerId)),
  "space-jam-2": new Set((spaceJam2Pool as { playerId: number }[]).map((e) => e.playerId)),
  "uncle-drew": new Set((uncleDrewPool as { playerId: number }[]).map((e) => e.playerId)),
  "like-mike": new Set((likeMikePool as { playerId: number }[]).map((e) => e.playerId)),
  hustle: new Set((hustlePool as { playerId: number }[]).map((e) => e.playerId)),
  "blue-chips": new Set((blueChipsPool as { playerId: number }[]).map((e) => e.playerId)),
  "the-analysts": new Set((theAnalystsPool as { playerId: number }[]).map((e) => e.playerId)),
  "sneaker-icons": new Set((sneakerIconsPool as { playerId: number }[]).map((e) => e.playerId)),
  "players-who-rap": new Set((playersWhoRapPool as { playerId: number }[]).map((e) => e.playerId)),
  "dunk-contest": new Set((dunkContestPool as { playerId: number }[]).map((e) => e.playerId)),
  "2k-covers": new Set((twoKCoversPool as { playerId: number }[]).map((e) => e.playerId)),
  "nba-brothers": new Set((nbaBrothersPool as { playerId: number }[]).map((e) => e.playerId)),
  "nba-dads-and-sons": new Set((nbaDadsAndSonsPool as { playerId: number }[]).map((e) => e.playerId)),
  "left-handed": new Set((leftHandedPool as { playerId: number }[]).map((e) => e.playerId)),
  "under-six-feet": new Set((underSixFeetPool as { playerId: number }[]).map((e) => e.playerId)),
  "one-and-done": new Set((oneAndDonePool as { playerId: number }[]).map((e) => e.playerId)),
};

/** How many roster players come from one or more themed pools. */
function countInPools(playerIds: number[], poolIds: string[]): number {
  return playerIds.filter((id) => poolIds.some((pool) => POOL_MEMBERS[pool]?.has(id))).length;
}

/** Rivalry pools: unlock by winning with a player from each side. */
const RIVALRY_POOL_MAP: Record<string, [string, string, string]> = {
  "lakers-vs-celtics": ["Lakers", "Celtics", "a Laker and a Celtic"],
  "bulls-vs-pistons": ["Bulls", "Pistons", "a Bull and a Piston"],
  "heat-vs-knicks": ["Heat", "Knicks", "a Heat player and a Knick"],
  "warriors-vs-cavaliers": ["Warriors", "Cavaliers", "a Warrior and a Cavalier"],
  "spurs-vs-lakers": ["Spurs", "Lakers", "a Spur and a Laker"],
  "celtics-vs-sixers": ["Celtics", "76ers", "a Celtic and a Sixer"],
};

const MOVIE_POOLS = ["space-jam", "space-jam-2", "uncle-drew", "like-mike", "hustle", "blue-chips"];

/** Themed pools: unlock by winning with enough players from that pool. */
const MEMBER_POOL_RULES: [poolId: string, needed: number, description: string, cost: number][] = [
  ["space-jam", 1, "Win with a Space Jam cast member", 500],
  ["space-jam-2", 1, "Win with a Space Jam 2 cast member", 500],
  ["uncle-drew", 1, "Win with an Uncle Drew cast member", 500],
  ["like-mike", 1, "Win with a Like Mike cameo", 500],
  ["hustle", 1, "Win with a Hustle cast member", 500],
  ["blue-chips", 1, "Win with a Blue Chips cast member", 500],
  ["the-analysts", 2, "Win with 2 future TV analysts", 500],
  ["sneaker-icons", 2, "Win with 2 signature-shoe players", 500],
  ["players-who-rap", 1, "Win with a player who raps", 500],
  ["dunk-contest", 2, "Win with 2 dunk contest legends", 500],
  ["2k-covers", 2, "Win with 2 2K cover athletes", 500],
  ["nba-brothers", 1, "Win with a player whose brother made the NBA", 500],
  ["nba-dads-and-sons", 1, "Win with a player from an NBA father-son pair", 500],
  ["left-handed", 2, "Win with 2 lefties", 500],
  ["under-six-feet", 1, "Win with a player under 6 feet", 500],
  ["one-and-done", 2, "Win with 2 one-and-done players", 500],
];

// ── All pool conditions ────────────────────────────────────────────

export const POOL_CONDITIONS: PoolUnlockCondition[] = [
  // Starter — always free
  { poolId: "modern-day", description: "Free", cost: 0 },
  { poolId: "fan-favorites", description: "Free to unlock", cost: 100 },
  { poolId: "highlight-reel", description: "Free to unlock", cost: 100 },
  { poolId: "clutch", description: "Free to unlock", cost: 100 },
  { poolId: "trash-talkers", description: "Free to unlock", cost: 100 },
  { poolId: "athletic-freaks", description: "Free to unlock", cost: 100 },

  // Accolades — 500 each (easy roster checks)
  {
    poolId: "all-stars",
    description: "Win with 3 All-Stars",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /All-Star/i) >= 3,
  },
  {
    poolId: "hall-of-fame",
    description: "Win with 3 Hall of Famers",
    cost: 500,
    checkWin: (ids) => countInCategory(ids, "hall-of-fame") >= 3,
  },
  {
    poolId: "champions",
    description: "Win with 3 champions",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /\bChampion\b/) >= 3,
  },
  {
    poolId: "nba-75",
    description: "Win with 3 NBA 75 players",
    cost: 750,
    checkWin: (ids) => countInCategory(ids, "nba-75") >= 3,
  },
  {
    poolId: "international",
    description: "Win with 3 international players",
    cost: 500,
    checkWin: (ids) => countInCategory(ids, "international") >= 3,
  },
  {
    poolId: "retired-jerseys",
    description: "Win with 3 retired jersey players",
    cost: 500,
    checkWin: (ids) => countInCategory(ids, "retired-jerseys") >= 3,
  },
  {
    poolId: "team-usa",
    description: "Win with 3 Team USA players",
    cost: 500,
    checkWin: (ids) => countInCategory(ids, "team-usa") >= 3,
  },

  // Awards — 500-750
  { poolId: "mvps", description: "Win with an MVP", cost: 750, checkWin: (ids) => countByAccolade(ids, /MVP/) >= 1 },
  {
    poolId: "all-nba",
    description: "Win with an All-NBA player",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /All-NBA/i) >= 1,
  },
  {
    poolId: "all-defense",
    description: "Win with a defender",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /Defen|DPOY/i) >= 1,
  },
  { poolId: "roty", description: "Win 5 games", cost: 500, winsRequired: 5 },
  {
    poolId: "dpoy",
    description: "Win with a DPOY",
    cost: 750,
    checkWin: (ids) => countByAccolade(ids, /Defensive P|DPOY/i) >= 1,
  },
  {
    poolId: "scoring-champs",
    description: "Win with a scoring champ",
    cost: 750,
    checkWin: (ids) => countByAccolade(ids, /Scor|PPG/i) >= 1,
  },

  // Rings — 500 to 1500
  {
    poolId: "no-rings",
    description: "Win with 0 champions",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /\bChampion\b/) === 0,
  },
  {
    poolId: "dynasty",
    description: "Win with 3 dynasty players",
    cost: 750,
    checkWin: (ids) => countInCategory(ids, "dynasty") >= 3,
  },
  {
    poolId: "three-peat",
    description: "Win with 3 players with 3+ rings",
    cost: 750,
    checkWin: (ids) =>
      countByProp(
        ids,
        (p) =>
          (p as unknown as { rings?: number }).rings !== undefined && (p as unknown as { rings?: number }).rings! >= 3,
      ) >= 3,
  },
  {
    poolId: "finals-mvps",
    description: "Win with a Finals MVP",
    cost: 750,
    checkWin: (ids) => countByAccolade(ids, /Finals MVP/i) >= 1,
  },
  { poolId: "six-plus-rings", description: "Win 50 games", cost: 1500, winsRequired: 50 },

  // Positions — 250 for individual, 500 for combo, 750 for style
  {
    poolId: "pg-only",
    description: "Win with 3 point guards",
    cost: 250,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "PG") >= 3,
  },
  {
    poolId: "sg-only",
    description: "Win with 3 shooting guards",
    cost: 250,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "SG") >= 3,
  },
  {
    poolId: "sf-only",
    description: "Win with 3 small forwards",
    cost: 250,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "SF") >= 3,
  },
  {
    poolId: "pf-only",
    description: "Win with 3 power forwards",
    cost: 250,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "PF") >= 3,
  },
  {
    poolId: "c-only",
    description: "Win with 3 centers",
    cost: 250,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "C") >= 3,
  },
  {
    poolId: "sixth-men",
    description: "Win with a 6th Man winner",
    cost: 500,
    checkWin: (ids) => countByAccolade(ids, /6MOY|6th Man|Sixth Man/i) >= 1,
  },
  {
    poolId: "guards-only",
    description: "Win with 3 guards",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "PG" || p.positions[0] === "SG") >= 3,
  },
  {
    poolId: "wings",
    description: "Win with 3 wings",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "SF") >= 3,
  },
  {
    poolId: "big-men",
    description: "Win with 3 centers or power forwards",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "C" || p.positions[0] === "PF") >= 3,
  },
  {
    poolId: "sharpshooters",
    description: "Win with a 3-Point Contest winner",
    cost: 750,
    checkWin: (ids) => countByAccolade(ids, /3.?P(oin)?t|Shoot/i) >= 1,
  },
  {
    poolId: "defenders",
    description: "Win with 3 defenders",
    cost: 750,
    checkWin: (ids) => countByAccolade(ids, /Defen|DPOY|Block|Steal/i) >= 3,
  },
  { poolId: "versatile", description: "Win 20 games", cost: 750, winsRequired: 20 },

  // Career Paths — 500-750
  {
    poolId: "one-team",
    description: "Win with 3 one-team players",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.teams.length === 1) >= 3,
  },
  {
    poolId: "journeymen",
    description: "Win with 3 players who played for 4+ teams",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.teams.length >= 4) >= 3,
  },
  { poolId: "undrafted", description: "Win 10 games", cost: 750, winsRequired: 10 },
  { poolId: "second-rounders", description: "Win 10 games", cost: 750, winsRequired: 10 },
  {
    poolId: "second-act",
    description: "Win with 3 players who played for 2+ teams",
    cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.teams.length >= 2) >= 3,
  },
  { poolId: "number-one-picks", description: "Win 15 games", cost: 750, winsRequired: 15 },

  // Analyst Lists — all 1000 (standardized)
  { poolId: "nick-wright-50", description: "Win 15 games", cost: 1000, winsRequired: 15 },
  { poolId: "simmons-pyramid", description: "Win 20 games", cost: 1000, winsRequired: 20 },
  { poolId: "espn-100", description: "Win 10 games", cost: 1000, winsRequired: 10 },
  { poolId: "ringer-top-40", description: "Win 15 games", cost: 1000, winsRequired: 15 },
  { poolId: "backpicks-goat", description: "Win 25 games", cost: 1000, winsRequired: 25 },
  { poolId: "hoopshype-25", description: "Win 30 games", cost: 1000, winsRequired: 30 },
  { poolId: "slam-75", description: "Win 10 games", cost: 1000, winsRequired: 10 },
  { poolId: "cbs-50", description: "Win 15 games", cost: 1000, winsRequired: 15 },
  { poolId: "athletic-75", description: "Win 20 games", cost: 1000, winsRequired: 20 },
  { poolId: "br-50", description: "Win 10 games", cost: 1000, winsRequired: 10 },
  { poolId: "fox-50", description: "Win 10 games", cost: 1000, winsRequired: 10 },
  { poolId: "statmuse-40", description: "Win 25 games", cost: 1000, winsRequired: 25 },

  // Team legends — win with 3 players from that franchise
  ...Object.entries(TEAM_POOL_MAP).map(([poolId, team]) => ({
    poolId,
    description: `Win with 3 ${team} players`,
    cost: 1000,
    checkWin: (ids: number[]) => countFromTeam(ids, team) >= 3,
  })),

  // Era pools — 500 each, varied win requirements
  { poolId: "2020s-stars", description: "Win 3 games", cost: 500, winsRequired: 3 },
  { poolId: "2010s-stars", description: "Win 3 games", cost: 500, winsRequired: 3 },
  { poolId: "2000s-stars", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "1990s-stars", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "1980s-stars", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "1970s-stars", description: "Win 10 games", cost: 500, winsRequired: 10 },
  { poolId: "1960s-stars", description: "Win 10 games", cost: 500, winsRequired: 10 },
  { poolId: "pre-merger", description: "Win 15 games", cost: 500, winsRequired: 15 },
  { poolId: "jordan-era", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "spacing-era", description: "Win 3 games", cost: 500, winsRequired: 3 },
  { poolId: "showtime-era", description: "Win 10 games", cost: 500, winsRequired: 10 },
  { poolId: "physical-era", description: "Win 5 games", cost: 500, winsRequired: 5 },

  // Jersey pools — win with a player wearing that number
  ...Object.entries(JERSEY_POOL_MAP).map(([poolId, nums]) => ({
    poolId,
    description: `Win with a #${nums.join(" or #")} player`,
    cost: 500,
    checkWin: (ids: number[]) => hasJerseyNumber(ids, nums),
  })),

  // Ultimate — endgame pools
  { poolId: "fifty-forty-ninety", description: "Win 30 games", cost: 1500, winsRequired: 30 },
  { poolId: "two-way", description: "Win 30 games", cost: 1500, winsRequired: 30 },
  { poolId: "floor-raisers", description: "Win 25 games", cost: 1500, winsRequired: 25 },
  { poolId: "goat-debate", description: "Win 50 games", cost: 2000, winsRequired: 50 },
  { poolId: "all-decades", description: "Win 75 games", cost: 3000, winsRequired: 75 },
  { poolId: "legends", description: "Win 100 games", cost: 5000, winsRequired: 100 },

  // ── Rivalries: a player from each side ──
  ...Object.entries(RIVALRY_POOL_MAP).map(([poolId, [a, b, who]]) => ({
    poolId,
    description: `Win with ${who}`,
    cost: 750,
    checkWin: (ids: number[]) => countFromTeam(ids, a) >= 1 && countFromTeam(ids, b) >= 1,
  })),

  // ── Movies, entertainment, showcase, family, fun: players from the pool ──
  ...MEMBER_POOL_RULES.map(([poolId, needed, description, cost]) => ({
    poolId,
    description,
    cost,
    checkWin: (ids: number[]) => countInPools(ids, [poolId]) >= needed,
  })),

  // ── Fictional ──
  {
    poolId: "fictional-legends",
    description: "Win with 2 basketball movie cast members",
    cost: 1000,
    checkWin: (ids: number[]) => countInPools(ids, MOVIE_POOLS) >= 2,
  },
  {
    poolId: "rappers",
    description: "Win with 2 players who rap",
    cost: 1000,
    checkWin: (ids: number[]) => countInPools(ids, ["players-who-rap"]) >= 2,
  },
];

/** Map for quick lookup. */
const CONDITIONS_MAP = new Map(POOL_CONDITIONS.map((c) => [c.poolId, c]));

/** All pool IDs that are part of the unlock system. */
const ALL_UNLOCK_POOL_IDS = new Set(POOL_CONDITIONS.map((c) => c.poolId));

// ── Public API ──────────────────────────────────────────────────────

/** Human-friendly display names for pools that don't appear in CATEGORIES or THEMES. */
export const POOL_DISPLAY: Record<string, { name: string; description?: string }> = {
  legends: { name: "All Legends", description: "Every legends pool combined — the biggest talent pool" },
  "goat-debate": { name: "GOAT Debate", description: "The consensus top 15 of all time" },
  "floor-raisers": { name: "Floor Raisers", description: "Solo carry artists who elevated teams" },
  "two-way": { name: "Two-Way Monsters", description: "Elite on both ends of the floor" },
  "jordan-era": { name: "Jordan Era", description: "Late 80s to late 90s — the iconic era" },
  "spacing-era": { name: "Spacing Era", description: "The 3-point revolution — 2015 and beyond" },
  "showtime-era": { name: "Showtime Era", description: "Early-mid 80s — fast breaks and flash" },
  "physical-era": { name: "Physical Era", description: "Early-mid 2000s — iso ball and bruising defense" },
  "fifty-forty-ninety": { name: "50-40-90 Club", description: "Ultra-efficient scorers" },
  "fan-favorites": { name: "Fan Favorites", description: "The most beloved players across eras" },
  "highlight-reel": { name: "Highlight Reel", description: "Dunkers and showmen" },
  clutch: { name: "Clutch", description: "Buzzer beaters and late-game killers" },
  "trash-talkers": { name: "Trash Talkers", description: "The biggest personalities in NBA history" },
  "athletic-freaks": { name: "Athletic Freaks", description: "Physical specimens and athletic marvels" },
  mvps: { name: "MVPs", description: "League MVP winners — the best of the best" },
  "all-nba": { name: "All-NBA", description: "All-NBA selections and perennial All-Stars" },
  "all-defense": { name: "All-Defense", description: "Elite defenders — All-Defense, blocks, steals leaders" },
  roty: { name: "ROTYs", description: "Every Rookie of the Year winner" },
  dpoy: { name: "DPOYs", description: "Defensive Player of the Year winners and All-Defense selections" },
  "scoring-champs": { name: "Scoring Champs", description: "Scoring title winners and 20+ PPG scorers" },
  "team-usa": { name: "Team USA", description: "American All-Stars who represented the red, white and blue" },
  "three-peat": { name: "Three-Peat Club", description: "Players with 3+ rings from dynasty teams" },
  "finals-mvps": { name: "Finals MVPs", description: "The greatest performers on the biggest stage" },
  "six-plus-rings": { name: "Hand of Rings", description: "The most decorated champions of all time" },
  "no-rings": { name: "No Rings", description: "All-time greats who never won a championship" },
  dynasty: { name: "Dynasties", description: "Players from the greatest team runs in history" },
  "big-men": { name: "Big Men Only", description: "Centers and power forwards — the paint is theirs" },
  "guards-only": { name: "Guards Only", description: "Point guards and shooting guards — backcourt battle" },
  wings: { name: "Wings Only", description: "Small forwards — the most versatile position" },
  "pg-only": { name: "PG Only", description: "Point guards only — floor generals" },
  "sg-only": { name: "SG Only", description: "Shooting guards only — bucket getters" },
  "sf-only": { name: "SF Only", description: "Small forwards only — do-it-all wings" },
  "pf-only": { name: "PF Only", description: "Power forwards only — stretch and bang" },
  "c-only": { name: "C Only", description: "Centers only — rim protectors and paint beasts" },
  versatile: { name: "Versatile", description: "Players who played 3+ positions" },
  sharpshooters: { name: "Sharpshooters", description: "Elite shooters and scoring champs" },
  defenders: { name: "Defenders", description: "DPOY winners and All-Defense selections" },
  "sixth-men": { name: "Sixth Men", description: "The best bench players in NBA history" },
  "one-team": { name: "One-Team Legends", description: "Lifers who never left their franchise" },
  journeymen: { name: "Journeymen", description: "Stars who played for 4+ teams" },
  undrafted: { name: "Undrafted", description: "Undrafted players who defied the odds" },
  "second-rounders": { name: "2nd Rounders", description: "Drafted in the 2nd round — overlooked gems" },
  "second-act": { name: "Second Act", description: "Stars who became iconic on a new team or bloomed late" },
  "number-one-picks": { name: "#1 Picks", description: "Every #1 overall pick — from generational to bust" },
  "jersey-5": { name: "Jersey #5", description: "Players who wore number 5" },
  "jersey-7": { name: "Jersey #7", description: "Players who wore number 7" },
  "jersey-11": { name: "Jersey #11", description: "Players who wore number 11" },
  "jersey-13": { name: "Jersey #13", description: "Players who wore number 13" },
  "jersey-21": { name: "Jersey #21", description: "Players who wore number 21" },
  "jersey-0": { name: "Jersey #0", description: "Players who wore number 0" },
  "jersey-1": { name: "Jersey #1", description: "Players who wore number 1" },
  "jersey-34": { name: "Jersey #34", description: "Players who wore number 34" },
  "slam-75": { name: "SLAM 75", description: "SLAM Magazine's greatest 75 players" },
  "cbs-50": { name: "CBS Top 50", description: "CBS Sports' top 50 greatest players" },
  "athletic-75": { name: "Athletic 75", description: "The Athletic's greatest 75 players" },
  "br-50": { name: "B/R Top 50", description: "Bleacher Report's 50 greatest players" },
  "fox-50": { name: "Fox Top 50", description: "Fox Sports' 50 greatest players" },
  "statmuse-40": { name: "StatMuse 40", description: "StatMuse's analytics-driven top 40" },
  "nick-wright-50": { name: "Nick Wright 50", description: "Nick Wright's top 50 of the last 50 years" },
  "simmons-pyramid": { name: "Simmons Pyramid", description: "Bill Simmons' Book of Basketball all-time ranking" },
  "espn-100": { name: "ESPN Top 100", description: "ESPN's 100 greatest NBA players of all time" },
  "ringer-top-40": { name: "Ringer Top 40", description: "The Ringer's most valuable careers ranking" },
  "backpicks-goat": { name: "Backpicks GOAT", description: "Ben Taylor's analytically rigorous all-time top 40" },
  "hoopshype-25": { name: "HoopsHype 25", description: "The consensus top 25 greatest players ever" },
  // Rivalry pools
  "lakers-vs-celtics": { name: "Lakers vs Celtics", description: "The greatest rivalry in NBA history" },
  "bulls-vs-pistons": { name: "Bulls vs Pistons", description: "Bad Boys vs His Airness" },
  "heat-vs-knicks": { name: "Heat vs Knicks", description: "90s grit meets South Beach flash" },
  "warriors-vs-cavaliers": { name: "Warriors vs Cavs", description: "The modern-era Finals rivalry" },
  "spurs-vs-lakers": { name: "Spurs vs Lakers", description: "Duncan vs Kobe — a generation of battles" },
  "celtics-vs-sixers": { name: "Celtics vs Sixers", description: "East Coast rivalry since the 60s" },
  // Movie pools
  "space-jam": { name: "Space Jam", description: "The Monstars' stolen talent — 1996 cast" },
  "space-jam-2": { name: "Space Jam 2", description: "A New Legacy — the 2021 squad" },
  "uncle-drew": { name: "Uncle Drew", description: "Get buckets — the 2018 movie cast" },
  "like-mike": { name: "Like Mike", description: "NBA cameos from the 2002 classic" },
  hustle: { name: "Hustle", description: "NBA stars from the 2022 Adam Sandler film" },
  "blue-chips": { name: "Blue Chips", description: "Blue-chip recruits — the 1994 movie and beyond" },
  // Entertainment
  "the-analysts": { name: "The Analysts", description: "NBA players who became TV commentators and analysts" },
  "sneaker-icons": { name: "Sneaker Icons", description: "Every player with their own signature shoe line" },
  "players-who-rap": { name: "Players Who Rap", description: "NBA players known for dropping bars" },
  // Showcase
  "dunk-contest": { name: "Dunk Contest", description: "Iconic dunkers and dunk contest legends" },
  "2k-covers": { name: "2K Covers", description: "Every NBA 2K cover athlete through the years" },
  // Family
  "nba-brothers": { name: "NBA Brothers", description: "Brother duos who both made it to the league" },
  "nba-dads-and-sons": { name: "Dads & Sons", description: "Father-son NBA dynasties across generations" },
  // Fun
  "left-handed": { name: "Left-Handed", description: "The best southpaws in NBA history" },
  "under-six-feet": { name: "Under 6 Feet", description: "Small guards who proved size doesn't matter" },
  "one-and-done": { name: "One-and-Done", description: "Players who left college after just one year" },
  // Fictional
  "fictional-legends": {
    name: "Fictional Legends",
    description: "Movie characters — Monstars, Uncle Drew, Bo Cruz and more",
  },
  rappers: { name: "Rappers", description: "Musicians who ball — J. Cole, Drake, 2 Chainz and more" },
};

/** Get pool display info (name, emoji, description) from categories or themes. */
export function poolDisplayInfo(poolId: string): { name: string; emoji?: string; description?: string } {
  const cat = CATEGORIES.find((c) => c.id === poolId);
  if (cat) return { name: cat.name, description: cat.description };
  const theme = THEMES.find((t) => t.id === poolId);
  if (theme) return { name: theme.name, emoji: theme.emoji, description: theme.description };
  const display = POOL_DISPLAY[poolId];
  if (display) return display;
  return { name: poolId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

/** Get the unlock condition for a pool. */
export function getPoolCondition(poolId: string): PoolUnlockCondition | null {
  return CONDITIONS_MAP.get(poolId) ?? null;
}

/** Check if a pool's unlock condition is met (tier-only, ignores purchase). */
export function isPoolTierUnlocked(poolId: string, wins: number, unlockedPools: string[] = []): boolean {
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true; // not gated (e.g. daily themes)
  const cond = CONDITIONS_MAP.get(poolId);
  if (!cond) return true;
  if (!cond.winsRequired && !cond.checkWin) return true; // no achievement needed (free or coin-only)
  // Win-count conditions check against wins
  if (cond.winsRequired) return wins >= cond.winsRequired;
  // Roster-based conditions are tracked in unlockedPools (checked after each game)
  return unlockedPools.includes(poolId);
}

/** Check if a pool is fully playable: condition met AND purchased (or free). */
export function isPoolUnlocked(
  poolId: string,
  wins: number,
  purchasedPools: string[] = [],
  unlockedPools: string[] = [],
): boolean {
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true;
  if (!isPoolTierUnlocked(poolId, wins, unlockedPools)) return false;
  // Free pools
  const cond = CONDITIONS_MAP.get(poolId);
  if (cond && cond.cost === 0) return true;
  return purchasedPools.includes(poolId);
}

/** Get the coin cost for a pool. */
export function getPoolCost(poolId: string): number {
  return CONDITIONS_MAP.get(poolId)?.cost ?? 0;
}

/**
 * Check a winning game's roster against all pool conditions.
 * Returns pool IDs that are newly unlocked by this game.
 * Called after each game save with the winning roster's player IDs.
 */
export function checkPoolUnlocks(playerIds: number[], alreadyUnlocked: string[]): string[] {
  const newlyUnlocked: string[] = [];
  for (const cond of POOL_CONDITIONS) {
    if (alreadyUnlocked.includes(cond.poolId)) continue;
    if (!cond.checkWin) continue; // win-count pools handled separately
    if (cond.checkWin(playerIds)) {
      newlyUnlocked.push(cond.poolId);
    }
  }
  return newlyUnlocked;
}

// ── Legacy compat (used by profile page PoolUnlockProgress) ────────

export interface UnlockTier {
  wins: number;
  label: string;
  pools: string[];
}

/** Get the tier label for a pool (for profile display). */
export function getPoolTier(poolId: string): UnlockTier | null {
  const cond = CONDITIONS_MAP.get(poolId);
  if (!cond) return null;
  // Determine tier label from cost
  if (cond.cost === 0) return { wins: 0, label: "Starter", pools: [poolId] };
  if (cond.cost <= 200) return { wins: 0, label: "Rookie", pools: [poolId] };
  if (cond.cost <= 500) return { wins: 0, label: "Veteran", pools: [poolId] };
  if (cond.cost <= 1000) return { wins: 0, label: "All-Star", pools: [poolId] };
  if (cond.cost <= 2000) return { wins: 0, label: "Superstar", pools: [poolId] };
  return { wins: 0, label: "Legend", pools: [poolId] };
}
