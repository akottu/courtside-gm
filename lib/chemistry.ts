import type { Roster } from "./types";

/**
 * Team chemistry bonuses. When multiple players on a roster wear the same
 * team's jersey (teams[0] — the pool-specific jersey), they get a synergy
 * boost to their effective ratings during the series simulation.
 *
 * - 2 players from the same team: +1.0 each
 * - 3 players from the same team: +1.5 each
 * - 4 players from the same team: +2.0 each
 * - 5 players from the same team: +3.0 each
 *
 * The boost is small enough that raw talent still wins, but big enough to
 * matter in a close series and to reward intentional team-building.
 */

/** Per-player chemistry bonus, keyed by roster slot index. */
export function chemistryBonuses(roster: Roster): number[] {
  const bonuses = new Array(roster.length).fill(0);

  // Count how many players share each team jersey
  const teamCounts = new Map<string, number[]>(); // team → slot indexes
  roster.forEach((entry, i) => {
    if (!entry) return;
    const team = entry.player.teams[0];
    if (!team) return;
    const slots = teamCounts.get(team) ?? [];
    slots.push(i);
    teamCounts.set(team, slots);
  });

  teamCounts.forEach((slots) => {
    if (slots.length < 2) return;
    const bonus =
      slots.length >= 5 ? 3.0 :
      slots.length >= 4 ? 2.0 :
      slots.length >= 3 ? 1.5 : 1.0;
    for (const idx of slots) {
      bonuses[idx] = bonus;
    }
  });

  return bonuses;
}

/** Total chemistry-adjusted team strength (average effective rating + chemistry). */
export function chemistryBoost(roster: Roster): number {
  const bonuses = chemistryBonuses(roster);
  const total = bonuses.reduce((sum, b) => sum + b, 0);
  return total / roster.length;
}

/**
 * Finds teammate connections for a roster. Returns a map of team → player
 * names for any team with 2+ players. Used by the UI to highlight synergies.
 */
export function teammatePairs(roster: Roster): Map<string, { team: string; count: number; slots: number[] }> {
  const teamCounts = new Map<string, { team: string; count: number; slots: number[] }>();

  roster.forEach((entry, i) => {
    if (!entry) return;
    const team = entry.player.teams[0];
    if (!team) return;
    const existing = teamCounts.get(team) ?? { team, count: 0, slots: [] };
    existing.count++;
    existing.slots.push(i);
    teamCounts.set(team, existing);
  });

  // Only return teams with 2+ players
  Array.from(teamCounts.keys()).forEach((key) => {
    if (teamCounts.get(key)!.count < 2) teamCounts.delete(key);
  });

  return teamCounts;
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

/**
 * Check if adding a player to a roster would create chemistry.
 * Used by CPU bidding to value same-team players higher.
 */
export function wouldCreateChemistry(player: { teams: string[] }, roster: Roster): { hasTeammate: boolean; teammateCount: number } {
  const team = player.teams[0];
  if (!team) return { hasTeammate: false, teammateCount: 0 };
  let count = 0;
  for (const entry of roster) {
    if (entry && entry.player.teams[0] === team) count++;
  }
  return { hasTeammate: count > 0, teammateCount: count };
}
