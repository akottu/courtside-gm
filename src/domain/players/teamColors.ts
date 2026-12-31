import { contrast } from "@/domain/progression/courtPaint";

export interface TeamColors {
  primary: string;
  secondary: string;
}

// Primary/secondary for every current NBA franchise, plus the defunct and
// relocated teams that appear in the player pool. Keys are the short team
// names used in src/content/players.json.
export const TEAM_COLORS: Record<string, TeamColors> = {
  // --- Current 30 ---------------------------------------------------------
  Hawks: { primary: "#E03A3E", secondary: "#C1D32F" },
  Celtics: { primary: "#007A33", secondary: "#BA9653" },
  Nets: { primary: "#1A1A1A", secondary: "#C9CBCB" },
  Hornets: { primary: "#1D1160", secondary: "#00788C" },
  Bulls: { primary: "#CE1141", secondary: "#000000" },
  Cavaliers: { primary: "#860038", secondary: "#FDBB30" },
  Mavericks: { primary: "#00538C", secondary: "#B8C4CA" },
  Nuggets: { primary: "#0E2240", secondary: "#FEC524" },
  Pistons: { primary: "#C8102E", secondary: "#1D42BA" },
  Warriors: { primary: "#1D428A", secondary: "#FFC72C" },
  Rockets: { primary: "#CE1141", secondary: "#C4CED4" },
  Pacers: { primary: "#002D62", secondary: "#FDBB30" },
  Clippers: { primary: "#C8102E", secondary: "#1D428A" },
  Lakers: { primary: "#552583", secondary: "#FDB927" },
  Grizzlies: { primary: "#5D76A9", secondary: "#12173F" },
  Heat: { primary: "#98002E", secondary: "#F9A01B" },
  Bucks: { primary: "#00471B", secondary: "#EEE1C6" },
  Timberwolves: { primary: "#0C2340", secondary: "#236192" },
  Pelicans: { primary: "#0C2340", secondary: "#C8102E" },
  Knicks: { primary: "#006BB6", secondary: "#F58426" },
  Thunder: { primary: "#007AC1", secondary: "#EF3B24" },
  Magic: { primary: "#0077C0", secondary: "#C4CED4" },
  "76ers": { primary: "#006BB6", secondary: "#ED174C" },
  Suns: { primary: "#1D1160", secondary: "#E56020" },
  "Trail Blazers": { primary: "#E03A3E", secondary: "#B6BFBF" },
  Kings: { primary: "#5A2D81", secondary: "#63727A" },
  Spurs: { primary: "#C4CED4", secondary: "#000000" },
  Raptors: { primary: "#CE1141", secondary: "#B4975A" },
  Jazz: { primary: "#002B5C", secondary: "#00471B" },
  Wizards: { primary: "#002B5C", secondary: "#E31837" },

  // --- Defunct, relocated and renamed -------------------------------------
  SuperSonics: { primary: "#006B3C", secondary: "#FFC200" },
  Bullets: { primary: "#CE1141", secondary: "#002B5C" },
  Bobcats: { primary: "#F9423A", secondary: "#008CA8" },
  Royals: { primary: "#C8102E", secondary: "#FDBB30" },
  Braves: { primary: "#000000", secondary: "#F58426" },
  Nationals: { primary: "#003DA5", secondary: "#C8102E" },
  Packers: { primary: "#002B5C", secondary: "#C8102E" },
  Zephyrs: { primary: "#002B5C", secondary: "#C8102E" },
  Stags: { primary: "#CE1141", secondary: "#1D428A" },
  Capitols: { primary: "#002B5C", secondary: "#C8102E" },
  Squires: { primary: "#E03A3E", secondary: "#003DA5" },
  Colonels: { primary: "#007A33", secondary: "#FDBB30" },
  Spirits: { primary: "#CC5500", secondary: "#000000" },
  Chaparrals: { primary: "#C8102E", secondary: "#0C2340" },
  Oaks: { primary: "#007A33", secondary: "#FFC72C" },
  Pipers: { primary: "#C8102E", secondary: "#000000" },
  Floridians: { primary: "#F9423A", secondary: "#FF8200" },
  Tams: { primary: "#00843D", secondary: "#FFC72C" },
  Cougars: { primary: "#003DA5", secondary: "#007A33" },
  Olympians: { primary: "#B22234", secondary: "#1D2D5C" },
  // --- Movie teams (character cards) ----------------------------------------
  Monstars: { primary: "#1C1C1C", secondary: "#8E44AD" },
  "Goon Squad": { primary: "#2B2B2B", secondary: "#B8F135" },
  "Toon Squad": { primary: "#F2F2F2", secondary: "#E8742C" },
  Harlem: { primary: "#5B3A29", secondary: "#E2C38B" },
  "Western University": { primary: "#1B4E9B", secondary: "#F2C200" },
  Knights: { primary: "#C8102E", secondary: "#0A0A0A" },
  "Flint Tropics": { primary: "#2DB34A", secondary: "#F5A623" },
  "Venice Beach": { primary: "#F6E7C1", secondary: "#D9532B" },
  Hickory: { primary: "#7A1F2B", secondary: "#F0E6D2" },
  // Old BAA, NBA and ABA teams (season versions wear their own team).
  Buccaneers: { primary: "#002D62", secondary: "#C8102E" },
  Stars: { primary: "#0033A0", secondary: "#C8102E" },
  Bombers: { primary: "#C8102E", secondary: "#FFFFFF" },
  Blackhawks: { primary: "#C8102E", secondary: "#000000" },
  Steamrollers: { primary: "#1F4E79", secondary: "#B0B7BC" },
  Rebels: { primary: "#F26522", secondary: "#002F6C" },
  Muskies: { primary: "#1F4E9B", secondary: "#FFC72C" },
  Falcons: { primary: "#6CACE4", secondary: "#0C2340" },
  Ironmen: { primary: "#C8102E", secondary: "#FFFFFF" },
  Condors: { primary: "#C8102E", secondary: "#FFB81C" },
  Pros: { primary: "#14234B", secondary: "#E4002B" },
  Conquistadors: { primary: "#FFC72C", secondary: "#D2232A" },
  Huskies: { primary: "#1D4F91", secondary: "#FFFFFF" },
  Amigos: { primary: "#E35205", secondary: "#000000" },
  Jets: { primary: "#00205B", secondary: "#C8102E" },
  "Red Skins": { primary: "#C8102E", secondary: "#000000" },
  Americans: { primary: "#C8102E", secondary: "#002F6C" },
};

// Used when a team isn't in the table, or a player has no teams listed —
// a neutral slate that still reads as a card rather than a broken one.
export const DEFAULT_TEAM_COLORS: TeamColors = { primary: "#3F3F46", secondary: "#71717A" };

/**
 * Colors for a team name as it appears in the player data.
 *
 * Some entries cover a franchise's move or rename ("SuperSonics/Thunder",
 * "Hornets/Pelicans"); the first name wins, matching the rule that a player's
 * first listed team is the one they're identified with.
 */
export function colorsForTeam(team: string | undefined): TeamColors {
  if (!team) return DEFAULT_TEAM_COLORS;
  const first = team.split("/")[0].trim();
  return TEAM_COLORS[first] ?? TEAM_COLORS[team.trim()] ?? DEFAULT_TEAM_COLORS;
}

/** A player's team color that reads on a dark card: the primary, else the secondary, else amber. */
export function teamAccentOnDark(teams: string[] | undefined): string {
  const { primary, secondary } = colorsForPlayer(teams);
  return [primary, secondary].find((c) => contrast(c, "#171717") >= 2.5) ?? "#F59E0B";
}

/** Colors for a player, from the first team they're listed with. */
export function colorsForPlayer(teams: string[] | undefined): TeamColors {
  return colorsForTeam(teams?.[0]);
}
