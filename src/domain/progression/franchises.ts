import { teamPalette } from "@/domain/players/jerseyColors";

/** The 30 franchises, keyed by current name; historical names map onto them. */
export const FRANCHISES: { id: string; team: string; city: string; color: string }[] = [
  { id: "ATL", team: "Hawks", city: "Atlanta", color: "#E03A3E" },
  { id: "BOS", team: "Celtics", city: "Boston", color: "#007A33" },
  { id: "BKN", team: "Nets", city: "Brooklyn", color: "#8A8D8F" },
  { id: "CHA", team: "Hornets", city: "Charlotte", color: "#00788C" },
  { id: "CHI", team: "Bulls", city: "Chicago", color: "#CE1141" },
  { id: "CLE", team: "Cavaliers", city: "Cleveland", color: "#860038" },
  { id: "DAL", team: "Mavericks", city: "Dallas", color: "#00538C" },
  { id: "DEN", team: "Nuggets", city: "Denver", color: "#FEC524" },
  { id: "DET", team: "Pistons", city: "Detroit", color: "#1D42BA" },
  { id: "GSW", team: "Warriors", city: "Golden State", color: "#FFC72C" },
  { id: "HOU", team: "Rockets", city: "Houston", color: "#CE1141" },
  { id: "IND", team: "Pacers", city: "Indiana", color: "#FDBB30" },
  { id: "LAC", team: "Clippers", city: "LA", color: "#C8102E" },
  { id: "LAL", team: "Lakers", city: "Los Angeles", color: "#FDB927" },
  { id: "MEM", team: "Grizzlies", city: "Memphis", color: "#5D76A9" },
  { id: "MIA", team: "Heat", city: "Miami", color: "#98002E" },
  { id: "MIL", team: "Bucks", city: "Milwaukee", color: "#00471B" },
  { id: "MIN", team: "Timberwolves", city: "Minnesota", color: "#78BE20" },
  { id: "NOP", team: "Pelicans", city: "New Orleans", color: "#B4975A" },
  { id: "NYK", team: "Knicks", city: "New York", color: "#F58426" },
  { id: "OKC", team: "Thunder", city: "Oklahoma City", color: "#007AC1" },
  { id: "ORL", team: "Magic", city: "Orlando", color: "#0077C0" },
  { id: "PHI", team: "76ers", city: "Philadelphia", color: "#006BB6" },
  { id: "PHX", team: "Suns", city: "Phoenix", color: "#E56020" },
  { id: "POR", team: "Trail Blazers", city: "Portland", color: "#E03A3E" },
  { id: "SAC", team: "Kings", city: "Sacramento", color: "#5A2D81" },
  { id: "SAS", team: "Spurs", city: "San Antonio", color: "#C4CED4" },
  { id: "TOR", team: "Raptors", city: "Toronto", color: "#CE1141" },
  { id: "UTA", team: "Jazz", city: "Utah", color: "#00A9B7" },
  { id: "WAS", team: "Wizards", city: "Washington", color: "#E31837" },
];

/** A team's three colors for its cosmetics: the main one, the outline, the piping. */
export interface TeamLook {
  body: string;
  trim: string;
  inner: string;
}

/**
 * Teams from the league's past, each with an achievement for winning a series with one of its players
 * (`dataTeam` as the pools name the team; `untilSeason` for a name the franchise still uses, like the
 * Vancouver Grizzlies). Two of them also have a name color, ring, banner and court in the locker
 * (COSMETIC_RETRO_IDS).
 */
export const RETRO_TEAMS: {
  id: string;
  team: string;
  city: string;
  dataTeam: string;
  untilSeason?: number;
  look: TeamLook;
}[] = [
  {
    id: "SEA",
    team: "SuperSonics",
    city: "Seattle",
    dataTeam: "SuperSonics",
    look: { body: "#00653A", trim: "#FFC200", inner: "#FFFFFF" },
  },
  {
    id: "WSB",
    team: "Bullets",
    city: "Washington",
    dataTeam: "Bullets",
    look: { body: "#CE1141", trim: "#FFFFFF", inner: "#002B5C" },
  },
  {
    id: "VAN",
    team: "Vancouver Grizzlies",
    city: "Vancouver",
    dataTeam: "Grizzlies",
    untilSeason: 2001,
    look: { body: "#00B2A9", trim: "#E43C40", inner: "#BC7844" },
  },
  {
    id: "BUF",
    team: "Braves",
    city: "Buffalo",
    dataTeam: "Braves",
    look: { body: "#2B6CB0", trim: "#F58426", inner: "#FFFFFF" },
  },
  {
    id: "CIN",
    team: "Royals",
    city: "Cincinnati",
    dataTeam: "Royals",
    look: { body: "#003DA5", trim: "#FFFFFF", inner: "#C8102E" },
  },
  {
    id: "KEN",
    team: "Colonels",
    city: "Kentucky",
    dataTeam: "Colonels",
    look: { body: "#007A33", trim: "#FDBB30", inner: "#FFFFFF" },
  },
  {
    id: "SYR",
    team: "Nationals",
    city: "Syracuse",
    dataTeam: "Nationals",
    look: { body: "#C8102E", trim: "#FDBB30", inner: "#FFFFFF" },
  },
  {
    id: "CHB",
    team: "Bobcats",
    city: "Charlotte",
    dataTeam: "Bobcats",
    look: { body: "#F9423A", trim: "#FFFFFF", inner: "#008CA8" },
  },
  {
    id: "STL",
    team: "Spirits",
    city: "St. Louis",
    dataTeam: "Spirits",
    look: { body: "#0C2340", trim: "#F37021", inner: "#C4CED4" },
  },
  {
    id: "VIR",
    team: "Squires",
    city: "Virginia",
    dataTeam: "Squires",
    look: { body: "#E03A3E", trim: "#FFFFFF", inner: "#003DA5" },
  },
];

/** How a team sorts in the locker: by name, the Vancouver Grizzlies beside the Grizzlies. */
const sortName = (team: string) => (team === "Vancouver Grizzlies" ? "Grizzlies Vancouver" : team);

/** The retro teams with cosmetics: two, so the 32 teams fill every locker grid (2, 4 and 8 to a row). The others
 *  are achievements only. */
export const COSMETIC_RETRO_IDS: readonly string[] = ["SEA", "CHB"];

/** Every team with cosmetics in the locker (name color, ring, banner, court), A to Z by team name: the 30
 *  franchises and the two cosmetic retro teams. */
export const COSMETIC_TEAMS: { id: string; team: string; city: string; retro: boolean }[] = [
  ...FRANCHISES.map((f) => ({ id: f.id, team: f.team, city: f.city, retro: false })),
  ...RETRO_TEAMS.filter((r) => COSMETIC_RETRO_IDS.includes(r.id)).map((r) => ({
    id: r.id,
    team: r.team,
    city: r.city,
    retro: true,
  })),
].sort((a, b) => sortName(a.team).localeCompare(sortName(b.team), "en", { numeric: true }));

/** Whether an id is a team's in the locker (a franchise's or a retro team's). */
export const isCosmeticTeam = (id: string): boolean => COSMETIC_TEAMS.some((t) => t.id === id);

/** A team's place in the locker's A to Z (for sorting its courts and banners). */
export const cosmeticTeamIndex = (id: string): number => COSMETIC_TEAMS.findIndex((t) => t.id === id);

/** A locker team's colors: a franchise's team look, or a retro team's own. */
export function cosmeticTeamLook(id: string): TeamLook {
  const retro = RETRO_TEAMS.find((r) => r.id === id);
  if (retro) return retro.look;
  const f = FRANCHISES.find((x) => x.id === id);
  const { body, trim, inner } = teamPalette(f?.team ?? id);
  return { body, trim, inner: inner ?? trim };
}
