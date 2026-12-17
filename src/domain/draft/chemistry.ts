import { getPool } from "@/domain/players/pools";
import type { Player, Roster } from "@/domain/types";

/**
 * Chemistry bonuses. Same-team players get a synergy boost during simulation.
 * In the International Stars pool, same-country also triggers chemistry.
 * When both apply, the higher bonus wins (no stacking).
 *
 * Each player in a group of N from the same franchise gets +N: two teammates
 * +2 each, three +3 each, up to thirteen in Full GM. The team's total grows
 * with the square of the group (N players × N), so a real stack, which is
 * rare and hard to assemble, is a serious edge. On a 5-man roster:
 * 2 → +0.8 team strength, 3 → +1.8, 4 → +3.2, 5 → +5.0.
 *
 * Off in single-franchise pools (the team legends pools), where every roster
 * is a full stack and the bonus would mean nothing.
 *
 * Franchise of the Month's head coach counts as one more teammate of the
 * players from his team (`coachTeam`): with two Lakers he makes a group of
 * three (+3 each), and one Laker and a Lakers coach are a pair (+2).
 */

function bonusForCount(count: number): number {
  return count >= 2 ? count : 0;
}

const singleFranchise = new Map<string, boolean>();

/** True when one franchise makes up nearly all of a pool (e.g. Lakers Legends): chemistry is off there. */
export function isSingleFranchisePool(category?: string): boolean {
  if (!category) return false;
  const known = singleFranchise.get(category);
  if (known !== undefined) return known;
  let single = false;
  try {
    const pool = getPool(category);
    const counts = new Map<string, number>();
    for (const p of pool) counts.set(p.teams[0], (counts.get(p.teams[0]) ?? 0) + 1);
    single = pool.length > 0 && Math.max(...Array.from(counts.values())) / pool.length >= 0.9;
  } catch {
    single = false;
  }
  singleFranchise.set(category, single);
  return single;
}

function groupBonuses(roster: Roster, keyFn: (p: Player) => string | undefined, extra?: string): number[] {
  const bonuses = new Array(roster.length).fill(0);
  const groups = new Map<string, number[]>();
  // One more member (no roster slot) in `extra`'s group: the head coach.
  const extraFor = (key: string) => (extra && key === extra ? 1 : 0);
  roster.forEach((entry, i) => {
    if (!entry) return;
    const key = keyFn(entry.player);
    if (!key) return;
    const slots = groups.get(key) ?? [];
    slots.push(i);
    groups.set(key, slots);
  });
  groups.forEach((slots, key) => {
    const size = slots.length + extraFor(key);
    if (size < 2) return;
    const bonus = bonusForCount(size);
    for (const idx of slots) {
      bonuses[idx] = Math.max(bonuses[idx], bonus);
    }
  });
  return bonuses;
}

/** Per-player chemistry bonus, keyed by roster slot index. `coachTeam`: a Franchise head coach's team. */
export function chemistryBonuses(roster: Roster, category?: string, coachTeam?: string): number[] {
  if (isSingleFranchisePool(category)) return roster.map(() => 0);

  // Team chemistry (always active)
  const teamBonuses = groupBonuses(roster, (p) => p.teams[0], coachTeam);

  // Country chemistry (active in international pool)
  if (category === "international") {
    const countryBonuses = groupBonuses(roster, (p) => p.country);
    // Take the max of team and country per slot
    return teamBonuses.map((tb, i) => Math.max(tb, countryBonuses[i]));
  }

  return teamBonuses;
}

/**
 * A Franchise head coach's own chemistry: like a player, +N when he and the players from his team make a group of N
 * (with two of his team's players, +3); nothing with none of them. It raises the rating his lift is worked from
 * (coachSeats).
 */
export function coachChemistry(players: readonly Pick<Player, "teams">[], coachTeam?: string): number {
  if (!coachTeam) return 0;
  return bonusForCount(players.filter((p) => p.teams[0] === coachTeam).length + 1);
}

/** Total chemistry-adjusted team strength (average effective rating + chemistry). */
export function chemistryBoost(roster: Roster, category?: string, coachTeam?: string): number {
  const bonuses = chemistryBonuses(roster, category, coachTeam);
  const total = bonuses.reduce((sum, b) => sum + b, 0);
  return total / roster.length;
}

/**
 * Finds connections for a roster. Returns a map of group label → slot info
 * for any group with 2+ players. Includes both team and country (for intl pool).
 */
export function teammatePairs(
  roster: Roster,
  category?: string,
): Map<string, { team: string; count: number; slots: number[] }> {
  const result = new Map<string, { team: string; count: number; slots: number[] }>();

  // Team connections
  roster.forEach((entry, i) => {
    if (!entry) return;
    const team = entry.player.teams[0];
    if (!team) return;
    const existing = result.get(team) ?? { team, count: 0, slots: [] };
    existing.count++;
    existing.slots.push(i);
    result.set(team, existing);
  });

  // Country connections (international pool)
  if (category === "international") {
    roster.forEach((entry, i) => {
      if (!entry) return;
      const country = entry.player.country;
      if (!country) return;
      const key = `country:${country}`;
      const existing = result.get(key) ?? { team: country, count: 0, slots: [] };
      // Don't double-count slots already highlighted by team chemistry
      if (!existing.slots.includes(i)) {
        existing.count++;
        existing.slots.push(i);
      }
      result.set(key, existing);
    });
  }

  // Only return groups with 2+ players
  Array.from(result.keys()).forEach((key) => {
    if (result.get(key)!.count < 2) result.delete(key);
  });

  return result;
}

/** Short team abbreviation for display (e.g. "Lakers" → "LAL"). */
const TEAM_ABBREVS: Record<string, string> = {
  "76ers": "PHI",
  Bobcats: "CHA",
  "Bobcats/Hornets": "CHA",
  Braves: "LAC",
  Bucks: "MIL",
  Bullets: "WAS",
  "Bullets/Wizards": "WAS",
  Bulls: "CHI",
  Cavaliers: "CLE",
  Celtics: "BOS",
  Clippers: "LAC",
  Grizzlies: "MEM",
  Hawks: "ATL",
  Heat: "MIA",
  Hornets: "CHA",
  "Hornets/Pelicans": "NOP",
  Jazz: "UTA",
  Kings: "SAC",
  Knicks: "NYK",
  Lakers: "LAL",
  Magic: "ORL",
  Mavericks: "DAL",
  Nationals: "SYR",
  Nets: "BKN",
  Nuggets: "DEN",
  Pacers: "IND",
  Pelicans: "NOP",
  Pistons: "DET",
  Raptors: "TOR",
  Rockets: "HOU",
  Royals: "SAC",
  Spurs: "SAS",
  Suns: "PHX",
  SuperSonics: "SEA",
  "SuperSonics/Thunder": "OKC",
  Thunder: "OKC",
  Timberwolves: "MIN",
  "Trail Blazers": "POR",
  Warriors: "GSW",
  Wizards: "WAS",
};

export function teamAbbrev(teamName: string): string {
  return TEAM_ABBREVS[teamName] ?? teamName.slice(0, 3).toUpperCase();
}

/** Country code for display in the International pool. */
const COUNTRY_CODES: Record<string, string> = {
  Canada: "CAN",
  Serbia: "SRB",
  France: "FRA",
  Australia: "AUS",
  Lithuania: "LTU",
  Spain: "ESP",
  Turkey: "TUR",
  Germany: "GER",
  Slovenia: "SVN",
  Latvia: "LAT",
  Croatia: "CRO",
  Greece: "GRE",
  Nigeria: "NGA",
  Jamaica: "JAM",
  China: "CHN",
  Argentina: "ARG",
  Montenegro: "MNE",
  Congo: "COG",
  Finland: "FIN",
  Cameroon: "CMR",
  Italy: "ITA",
  Senegal: "SEN",
  "New Zealand": "NZL",
  Sudan: "SDN",
  Romania: "ROU",
  Russia: "RUS",
  "U.S. Virgin Islands": "VIR",
};
export function countryCode(country: string): string {
  return COUNTRY_CODES[country] ?? country.slice(0, 3).toUpperCase();
}

/**
 * Check if adding a player to a roster would create chemistry.
 * Used by CPU bidding to value same-team players higher.
 */
export function wouldCreateChemistry(
  player: { teams: string[]; country?: string },
  roster: Roster,
  category?: string,
): { hasTeammate: boolean; teammateCount: number } {
  const team = player.teams[0];
  let teamCount = 0;
  if (team) {
    for (const entry of roster) {
      if (entry && entry.player.teams[0] === team) teamCount++;
    }
  }

  // Also check country in international pool
  let countryCount = 0;
  if (category === "international" && player.country) {
    for (const entry of roster) {
      if (entry && entry.player.country === player.country) countryCount++;
    }
  }

  const best = Math.max(teamCount, countryCount);
  return { hasTeammate: best > 0, teammateCount: best };
}
