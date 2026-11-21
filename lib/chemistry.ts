import type { Player, Roster } from "./types";

/**
 * Chemistry bonuses. Same-team players get a synergy boost during simulation.
 * In the International Stars pool, same-country also triggers chemistry.
 * When both apply, the higher bonus wins (no stacking).
 *
 * Whole numbers only, so the bonus reads cleanly on every card:
 * - 2 matching: +1 each
 * - 3 matching: +2 each (was +1.5)
 * - 4 matching: +2 each
 * - 5 matching: +3 each
 * A bigger group still always adds more in total (3 × 2 < 4 × 2 < 5 × 3).
 */

function bonusForCount(count: number): number {
  if (count >= 5) return 3;
  if (count >= 3) return 2;
  if (count >= 2) return 1;
  return 0;
}

function groupBonuses(roster: Roster, keyFn: (p: Player) => string | undefined): number[] {
  const bonuses = new Array(roster.length).fill(0);
  const groups = new Map<string, number[]>();
  roster.forEach((entry, i) => {
    if (!entry) return;
    const key = keyFn(entry.player);
    if (!key) return;
    const slots = groups.get(key) ?? [];
    slots.push(i);
    groups.set(key, slots);
  });
  groups.forEach((slots) => {
    if (slots.length < 2) return;
    const bonus = bonusForCount(slots.length);
    for (const idx of slots) {
      bonuses[idx] = Math.max(bonuses[idx], bonus);
    }
  });
  return bonuses;
}

/** Per-player chemistry bonus, keyed by roster slot index. */
export function chemistryBonuses(roster: Roster, category?: string): number[] {
  // Team chemistry (always active)
  const teamBonuses = groupBonuses(roster, (p) => p.teams[0]);

  // Country chemistry (active in international pool)
  if (category === "international") {
    const countryBonuses = groupBonuses(roster, (p) =>
      (p as Player & { country?: string }).country
    );
    // Take the max of team and country per slot
    return teamBonuses.map((tb, i) => Math.max(tb, countryBonuses[i]));
  }

  return teamBonuses;
}

/** Total chemistry-adjusted team strength (average effective rating + chemistry). */
export function chemistryBoost(roster: Roster, category?: string): number {
  const bonuses = chemistryBonuses(roster, category);
  const total = bonuses.reduce((sum, b) => sum + b, 0);
  return total / roster.length;
}

/**
 * Finds connections for a roster. Returns a map of group label → slot info
 * for any group with 2+ players. Includes both team and country (for intl pool).
 */
export function teammatePairs(roster: Roster, category?: string): Map<string, { team: string; count: number; slots: number[] }> {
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
      const country = (entry.player as Player & { country?: string }).country;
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
  "Bobcats": "CHA",
  "Bobcats/Hornets": "CHA",
  "Braves": "LAC",
  "Bucks": "MIL",
  "Bullets": "WAS",
  "Bullets/Wizards": "WAS",
  "Bulls": "CHI",
  "Cavaliers": "CLE",
  "Celtics": "BOS",
  "Clippers": "LAC",
  "Grizzlies": "MEM",
  "Hawks": "ATL",
  "Heat": "MIA",
  "Hornets": "CHA",
  "Hornets/Pelicans": "NOP",
  "Jazz": "UTA",
  "Kings": "SAC",
  "Knicks": "NYK",
  "Lakers": "LAL",
  "Magic": "ORL",
  "Mavericks": "DAL",
  "Nationals": "SYR",
  "Nets": "BKN",
  "Nuggets": "DEN",
  "Pacers": "IND",
  "Pelicans": "NOP",
  "Pistons": "DET",
  "Raptors": "TOR",
  "Rockets": "HOU",
  "Royals": "SAC",
  "Spurs": "SAS",
  "Suns": "PHX",
  "SuperSonics": "SEA",
  "SuperSonics/Thunder": "OKC",
  "Thunder": "OKC",
  "Timberwolves": "MIN",
  "Trail Blazers": "POR",
  "Warriors": "GSW",
  "Wizards": "WAS",
};

export function teamAbbrev(teamName: string): string {
  return TEAM_ABBREVS[teamName] ?? teamName.slice(0, 3).toUpperCase();
}

/** Country code for display in the International pool. */
const COUNTRY_CODES: Record<string, string> = {
  Canada: "CAN", Serbia: "SRB", France: "FRA", Australia: "AUS",
  Lithuania: "LTU", Spain: "ESP", Turkey: "TUR", Germany: "GER",
  Slovenia: "SVN", Latvia: "LAT", Croatia: "CRO", Greece: "GRE",
  Nigeria: "NGA", Jamaica: "JAM", China: "CHN", Argentina: "ARG",
  Montenegro: "MNE", Congo: "COG", Finland: "FIN", Cameroon: "CMR",
  Italy: "ITA", Senegal: "SEN", "New Zealand": "NZL", Sudan: "SDN",
  Romania: "ROU", Russia: "RUS", "U.S. Virgin Islands": "VIR",
};
export function countryCode(country: string): string {
  return COUNTRY_CODES[country] ?? country.slice(0, 3).toUpperCase();
}

/**
 * Check if adding a player to a roster would create chemistry.
 * Used by CPU bidding to value same-team players higher.
 */
export function wouldCreateChemistry(player: { teams: string[]; country?: string }, roster: Roster, category?: string): { hasTeammate: boolean; teammateCount: number } {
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
      if (entry && (entry.player as Player & { country?: string }).country === player.country) countryCount++;
    }
  }

  const best = Math.max(teamCount, countryCount);
  return { hasTeammate: best > 0, teammateCount: best };
}
