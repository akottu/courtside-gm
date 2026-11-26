/**
 * Unified pool resolution — reads from per-pool JSON files in data/pools/.
 * Each pool file is an array of self-contained PoolEntry objects.
 * Players with the same playerId are deduplicated during draft draw.
 */
import { CATEGORIES } from "./categories";
import { drawFromPool } from "./categories";
import { THEMES } from "./dailyThemes";
import { POOL_DISPLAY } from "./poolUnlocks";
import { random } from "./rng";
import type { Player, PoolEntry } from "./types";
import { poolEntryToPlayer } from "./types";

// Import all pool files statically so Next.js bundles them.
// New pools: add the import + register in POOL_DATA.

import allDecades from "@/data/pools/all-decades.json";
import hallOfFame from "@/data/pools/hall-of-fame.json";
import allStars from "@/data/pools/all-stars.json";
import champions from "@/data/pools/champions.json";
import nba75 from "@/data/pools/nba-75.json";
import international from "@/data/pools/international.json";
import retiredJerseys from "@/data/pools/retired-jerseys.json";
import modernDay from "@/data/pools/modern-day.json";
import fanFavorites from "@/data/pools/fan-favorites.json";
import highlightReel from "@/data/pools/highlight-reel.json";
import clutch from "@/data/pools/clutch.json";
import trashTalkers from "@/data/pools/trash-talkers.json";
import athleticFreaks from "@/data/pools/athletic-freaks.json";

// Team legends
import lakersLegends from "@/data/pools/lakers-legends.json";
import celticsLegends from "@/data/pools/celtics-legends.json";
import bullsLegends from "@/data/pools/bulls-legends.json";
import warriorsLegends from "@/data/pools/warriors-legends.json";
import knicksLegends from "@/data/pools/knicks-legends.json";
import heatLegends from "@/data/pools/heat-legends.json";
import sixersLegends from "@/data/pools/sixers-legends.json";
import rocketsLegends from "@/data/pools/rockets-legends.json";
import sunsLegends from "@/data/pools/suns-legends.json";
import mavsLegends from "@/data/pools/mavs-legends.json";
import spursLegends from "@/data/pools/spurs-legends.json";
import bucksLegends from "@/data/pools/bucks-legends.json";

// Accolade-based
import noRings from "@/data/pools/no-rings.json";
import dynasty from "@/data/pools/dynasty.json";

// Position-based
import bigMen from "@/data/pools/big-men.json";
import guardsOnly from "@/data/pools/guards-only.json";
import wings from "@/data/pools/wings.json";

// Style-based
import oneTeam from "@/data/pools/one-team.json";
import journeymen from "@/data/pools/journeymen.json";

// Champions & Rings
import teamUsa from "@/data/pools/team-usa.json";
import threePeat from "@/data/pools/three-peat.json";
import finalsMvps from "@/data/pools/finals-mvps.json";
import sixPlusRings from "@/data/pools/six-plus-rings.json";

// Position pools
import pgOnly from "@/data/pools/pg-only.json";
import sgOnly from "@/data/pools/sg-only.json";
import sfOnly from "@/data/pools/sf-only.json";
import pfOnly from "@/data/pools/pf-only.json";
import cOnly from "@/data/pools/c-only.json";
import versatile from "@/data/pools/versatile.json";
import sharpshooters from "@/data/pools/sharpshooters.json";
import defenders from "@/data/pools/defenders.json";
import sixthMen from "@/data/pools/sixth-men.json";

// Career Paths
import undrafted from "@/data/pools/undrafted.json";
import secondAct from "@/data/pools/second-act.json";
import secondRounders from "@/data/pools/second-rounders.json";
import numberOnePicks from "@/data/pools/number-one-picks.json";

// Jersey number
import jersey0 from "@/data/pools/jersey-0.json";
import jersey1 from "@/data/pools/jersey-1.json";
import jersey3 from "@/data/pools/jersey-3.json";
import jersey5 from "@/data/pools/jersey-5.json";
import jersey7 from "@/data/pools/jersey-7.json";
import jersey11 from "@/data/pools/jersey-11.json";
import jersey13 from "@/data/pools/jersey-13.json";
import jersey21 from "@/data/pools/jersey-21.json";
import jersey23 from "@/data/pools/jersey-23.json";
import jersey24 from "@/data/pools/jersey-24.json";
import jersey33 from "@/data/pools/jersey-33.json";
import jersey34 from "@/data/pools/jersey-34.json";

// Awards
import mvps from "@/data/pools/mvps.json";
import allNba from "@/data/pools/all-nba.json";
import allDefense from "@/data/pools/all-defense.json";
import roty from "@/data/pools/roty.json";
import dpoy from "@/data/pools/dpoy.json";
import scoringChamps from "@/data/pools/scoring-champs.json";

// Analyst Lists
import nickWright50 from "@/data/pools/nick-wright-50.json";
import simmonsPyramid from "@/data/pools/simmons-pyramid.json";
import espn100 from "@/data/pools/espn-100.json";
import ringerTop40 from "@/data/pools/ringer-top-40.json";
import backpicksGoat from "@/data/pools/backpicks-goat.json";
import hoopshype25 from "@/data/pools/hoopshype-25.json";
import slam75 from "@/data/pools/slam-75.json";
import cbs50 from "@/data/pools/cbs-50.json";
import athletic75 from "@/data/pools/athletic-75.json";
import br50 from "@/data/pools/br-50.json";
import fox50 from "@/data/pools/fox-50.json";
import statmuse40 from "@/data/pools/statmuse-40.json";

// Rivalry
import lakersVsCeltics from "@/data/pools/lakers-vs-celtics.json";
import bullsVsPistons from "@/data/pools/bulls-vs-pistons.json";
import heatVsKnicks from "@/data/pools/heat-vs-knicks.json";
import warriorsVsCavaliers from "@/data/pools/warriors-vs-cavaliers.json";
import spursVsLakers from "@/data/pools/spurs-vs-lakers.json";
import celticsVsSixers from "@/data/pools/celtics-vs-sixers.json";

// Movies
import spaceJam from "@/data/pools/space-jam.json";
import spaceJam2 from "@/data/pools/space-jam-2.json";
import uncleDrew from "@/data/pools/uncle-drew.json";
import likeMike from "@/data/pools/like-mike.json";
import hustle from "@/data/pools/hustle.json";
import blueChips from "@/data/pools/blue-chips.json";

// Entertainment
import theAnalysts from "@/data/pools/the-analysts.json";
import sneakerIcons from "@/data/pools/sneaker-icons.json";
import playersWhoRap from "@/data/pools/players-who-rap.json";

// Showcase
import dunkContest from "@/data/pools/dunk-contest.json";
import twoKCovers from "@/data/pools/2k-covers.json";

// Family
import nbaBrothers from "@/data/pools/nba-brothers.json";
import nbaDadsAndSons from "@/data/pools/nba-dads-and-sons.json";

// Fictional
import fictionalLegends from "@/data/pools/fictional-legends.json";
import rappers from "@/data/pools/rappers.json";

// Fun
import leftHanded from "@/data/pools/left-handed.json";
import underSixFeet from "@/data/pools/under-six-feet.json";
import oneAndDone from "@/data/pools/one-and-done.json";

// Ultimate
import goatDebate from "@/data/pools/goat-debate.json";
import floorRaisers from "@/data/pools/floor-raisers.json";
import twoWay from "@/data/pools/two-way.json";
import fiftyFortyNinety from "@/data/pools/fifty-forty-ninety.json";

// Decade
import preMerger from "@/data/pools/pre-merger.json";
import stars1960s from "@/data/pools/1960s-stars.json";
import stars1970s from "@/data/pools/1970s-stars.json";
import stars1980s from "@/data/pools/1980s-stars.json";
import stars1990s from "@/data/pools/1990s-stars.json";
import stars2000s from "@/data/pools/2000s-stars.json";
import stars2010s from "@/data/pools/2010s-stars.json";
import stars2020s from "@/data/pools/2020s-stars.json";
import jordanEra from "@/data/pools/jordan-era.json";
import spacingEra from "@/data/pools/spacing-era.json";
import showtimeEra from "@/data/pools/showtime-era.json";
import physicalEra from "@/data/pools/physical-era.json";

/** Map of pool ID → raw entries. */
const POOL_DATA: Record<string, PoolEntry[]> = {
  "all-decades": allDecades as PoolEntry[],
  "hall-of-fame": hallOfFame as PoolEntry[],
  "all-stars": allStars as PoolEntry[],
  champions: champions as PoolEntry[],
  "nba-75": nba75 as PoolEntry[],
  international: international as PoolEntry[],
  "retired-jerseys": retiredJerseys as PoolEntry[],
  "modern-day": modernDay as PoolEntry[],
  "fan-favorites": fanFavorites as PoolEntry[],
  "highlight-reel": highlightReel as PoolEntry[],
  clutch: clutch as PoolEntry[],
  "trash-talkers": trashTalkers as PoolEntry[],
  "athletic-freaks": athleticFreaks as PoolEntry[],
  // Team legends
  "lakers-legends": lakersLegends as PoolEntry[],
  "celtics-legends": celticsLegends as PoolEntry[],
  "bulls-legends": bullsLegends as PoolEntry[],
  "warriors-legends": warriorsLegends as PoolEntry[],
  "knicks-legends": knicksLegends as PoolEntry[],
  "heat-legends": heatLegends as PoolEntry[],
  "sixers-legends": sixersLegends as PoolEntry[],
  "rockets-legends": rocketsLegends as PoolEntry[],
  "suns-legends": sunsLegends as PoolEntry[],
  "mavs-legends": mavsLegends as PoolEntry[],
  "spurs-legends": spursLegends as PoolEntry[],
  "bucks-legends": bucksLegends as PoolEntry[],
  // Champions & Rings
  "no-rings": noRings as PoolEntry[],
  dynasty: dynasty as PoolEntry[],
  "team-usa": teamUsa as PoolEntry[],
  "three-peat": threePeat as PoolEntry[],
  "finals-mvps": finalsMvps as PoolEntry[],
  "six-plus-rings": sixPlusRings as PoolEntry[],
  // Position
  "big-men": bigMen as PoolEntry[],
  "guards-only": guardsOnly as PoolEntry[],
  wings: wings as PoolEntry[],
  "pg-only": pgOnly as PoolEntry[],
  "sg-only": sgOnly as PoolEntry[],
  "sf-only": sfOnly as PoolEntry[],
  "pf-only": pfOnly as PoolEntry[],
  "c-only": cOnly as PoolEntry[],
  versatile: versatile as PoolEntry[],
  sharpshooters: sharpshooters as PoolEntry[],
  defenders: defenders as PoolEntry[],
  "sixth-men": sixthMen as PoolEntry[],
  // Career Paths
  "one-team": oneTeam as PoolEntry[],
  journeymen: journeymen as PoolEntry[],
  undrafted: undrafted as PoolEntry[],
  "second-act": secondAct as PoolEntry[],
  "second-rounders": secondRounders as PoolEntry[],
  "number-one-picks": numberOnePicks as PoolEntry[],
  // Jersey number
  "jersey-0": jersey0 as PoolEntry[],
  "jersey-1": jersey1 as PoolEntry[],
  "jersey-3": jersey3 as PoolEntry[],
  "jersey-5": jersey5 as PoolEntry[],
  "jersey-7": jersey7 as PoolEntry[],
  "jersey-11": jersey11 as PoolEntry[],
  "jersey-13": jersey13 as PoolEntry[],
  "jersey-21": jersey21 as PoolEntry[],
  "jersey-23": jersey23 as PoolEntry[],
  "jersey-24": jersey24 as PoolEntry[],
  "jersey-33": jersey33 as PoolEntry[],
  "jersey-34": jersey34 as PoolEntry[],
  // Awards
  mvps: mvps as PoolEntry[],
  "all-nba": allNba as PoolEntry[],
  "all-defense": allDefense as PoolEntry[],
  roty: roty as PoolEntry[],
  dpoy: dpoy as PoolEntry[],
  "scoring-champs": scoringChamps as PoolEntry[],
  // Analyst Lists
  "nick-wright-50": nickWright50 as PoolEntry[],
  "simmons-pyramid": simmonsPyramid as PoolEntry[],
  "espn-100": espn100 as PoolEntry[],
  "ringer-top-40": ringerTop40 as PoolEntry[],
  "backpicks-goat": backpicksGoat as PoolEntry[],
  "hoopshype-25": hoopshype25 as PoolEntry[],
  "slam-75": slam75 as PoolEntry[],
  "cbs-50": cbs50 as PoolEntry[],
  "athletic-75": athletic75 as PoolEntry[],
  "br-50": br50 as PoolEntry[],
  "fox-50": fox50 as PoolEntry[],
  "statmuse-40": statmuse40 as PoolEntry[],
  // Decade
  "pre-merger": preMerger as PoolEntry[],
  "1960s-stars": stars1960s as PoolEntry[],
  "1970s-stars": stars1970s as PoolEntry[],
  "1980s-stars": stars1980s as PoolEntry[],
  "1990s-stars": stars1990s as PoolEntry[],
  "2000s-stars": stars2000s as PoolEntry[],
  "2010s-stars": stars2010s as PoolEntry[],
  "2020s-stars": stars2020s as PoolEntry[],
  "jordan-era": jordanEra as PoolEntry[],
  "spacing-era": spacingEra as PoolEntry[],
  "showtime-era": showtimeEra as PoolEntry[],
  "physical-era": physicalEra as PoolEntry[],
  // Rivalry
  "lakers-vs-celtics": lakersVsCeltics as PoolEntry[],
  "bulls-vs-pistons": bullsVsPistons as PoolEntry[],
  "heat-vs-knicks": heatVsKnicks as PoolEntry[],
  "warriors-vs-cavaliers": warriorsVsCavaliers as PoolEntry[],
  "spurs-vs-lakers": spursVsLakers as PoolEntry[],
  "celtics-vs-sixers": celticsVsSixers as PoolEntry[],
  // Movies
  "space-jam": spaceJam as PoolEntry[],
  "space-jam-2": spaceJam2 as PoolEntry[],
  "uncle-drew": uncleDrew as PoolEntry[],
  "like-mike": likeMike as PoolEntry[],
  hustle: hustle as PoolEntry[],
  "blue-chips": blueChips as PoolEntry[],
  // Entertainment
  "the-analysts": theAnalysts as PoolEntry[],
  "sneaker-icons": sneakerIcons as PoolEntry[],
  "players-who-rap": playersWhoRap as PoolEntry[],
  // Showcase
  "dunk-contest": dunkContest as PoolEntry[],
  "2k-covers": twoKCovers as PoolEntry[],
  // Family
  "nba-brothers": nbaBrothers as PoolEntry[],
  "nba-dads-and-sons": nbaDadsAndSons as PoolEntry[],
  // Fun
  "left-handed": leftHanded as PoolEntry[],
  "under-six-feet": underSixFeet as PoolEntry[],
  "one-and-done": oneAndDone as PoolEntry[],
  // Fictional
  "fictional-legends": fictionalLegends as PoolEntry[],
  rappers: rappers as PoolEntry[],
  // Ultimate
  "goat-debate": goatDebate as PoolEntry[],
  "floor-raisers": floorRaisers as PoolEntry[],
  "two-way": twoWay as PoolEntry[],
  "fifty-forty-ninety": fiftyFortyNinety as PoolEntry[],
};

/** The "Legends" meta-pool: all non-modern, non-all-decades standard pools merged. */
const LEGENDS_POOLS = ["hall-of-fame", "all-stars", "champions", "nba-75", "international", "retired-jerseys"];

/**
 * Deduplicate entries by playerId — when the same player appears multiple times
 * (e.g. Thunder KD and Warriors KD), pick one at random.
 * This is used when drawing for the draft so you never face two versions of the same player.
 */
function deduplicateByPlayerId(entries: PoolEntry[]): PoolEntry[] {
  const grouped = new Map<number, PoolEntry[]>();
  for (const e of entries) {
    const existing = grouped.get(e.playerId) ?? [];
    existing.push(e);
    grouped.set(e.playerId, existing);
  }
  // For each player, pick one entry (random for multi-version, only entry for single-version)
  const result: PoolEntry[] = [];
  Array.from(grouped.values()).forEach((versions) => {
    if (versions.length === 1) {
      result.push(versions[0]);
    } else {
      // Pick a version — uses seeded RNG when a seed is set (weekly challenge)
      const idx = Math.floor(random("dedup") * versions.length);
      result.push(versions[idx]);
    }
  });
  return result;
}

/** All valid pool IDs: anything in POOL_DATA + "legends" meta-pool. */
export function isValidPoolId(id: string): boolean {
  return id === "legends" || id in POOL_DATA;
}

/** Human-readable name for any pool ID. */
export function poolName(id: string): string {
  if (id === "legends") return "Legends";
  const cat = CATEGORIES.find((c) => c.id === id);
  if (cat) return cat.name;
  const theme = THEMES.find((t) => t.id === id);
  if (theme) return theme.name;
  const display = POOL_DISPLAY[id];
  if (display) return display.name;
  // Fallback: title-case with common abbreviations and small words handled
  return id.replace(/-/g, " ").replace(/\b\w+/g, (w, offset) => {
    const lower = w.toLowerCase();
    // All-caps abbreviations
    if (
      [
        "nba",
        "nfl",
        "usa",
        "mvp",
        "mvps",
        "pg",
        "sg",
        "sf",
        "pf",
        "cbs",
        "espn",
        "br",
        "fox",
        "2k",
        "roty",
        "dpoy",
      ].includes(lower)
    ) {
      return w.toUpperCase();
    }
    // Small words stay lowercase (except at start)
    if (offset > 0 && ["vs", "and", "the", "of", "in", "at", "by", "for", "to", "a", "an"].includes(lower)) {
      return lower;
    }
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
}

/**
 * Get the full player pool for any pool ID.
 * Returns Player objects (converted from PoolEntry) with pool-specific ratings/teams.
 */
export function getPool(poolId: string): Player[] {
  if (poolId === "legends") {
    // Merge all legends pools, deduplicate by playerId
    const allEntries: PoolEntry[] = [];
    const seen = new Set<number>();
    for (const lpId of LEGENDS_POOLS) {
      const poolEntries = POOL_DATA[lpId] ?? [];
      for (const e of poolEntries) {
        if (!seen.has(e.playerId)) {
          seen.add(e.playerId);
          allEntries.push(e);
        }
      }
    }
    return allEntries.map(poolEntryToPlayer);
  }

  const entries = POOL_DATA[poolId];
  if (!entries) return [];

  return deduplicateByPlayerId(entries).map(poolEntryToPlayer);
}

/**
 * Get the raw pool entries (before dedup) — useful when you need multi-version data.
 */
export function getPoolEntries(poolId: string): PoolEntry[] {
  return POOL_DATA[poolId] ?? [];
}

/** Draw a 10-player draft pool from any pool ID (with dedup and position balancing). */
export function drawPool(poolId: string): Player[] {
  return drawFromPool(getPool(poolId));
}

/**
 * All pool IDs available.
 */
export function allPoolIds(): string[] {
  return Object.keys(POOL_DATA);
}

/** Number of unique players in a pool (after dedup). */
export function poolSize(poolId: string): number {
  return getPool(poolId).length;
}
