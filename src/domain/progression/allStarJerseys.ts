import type { JerseyKit, KitPattern } from "./jerseyKits";

/**
 * Each season's All-Star Game jerseys (seasons are end years: 1996 is the game in February 1996), for a Legend's
 * tier V and a team jersey's: what his conference wore that year, with "EAST" or "WEST" across the chest.
 *
 * Where the game had its own jerseys they follow the real ones. Before 1995 the record describes their style
 * (host-team themes 1967-80, stars and stripes in 1978, the diagonal in 1979, the conservative 1980s, the glitzy
 * early '90s) more than their colors, so those years take that style in the colors of their day. From 1997 to 2002
 * the stars wore their own teams' uniforms, and 1999 had no game: those years have an East and a West jersey
 * designed in that era's style. From 2018 the teams were drafted (Team LeBron and the rest) and 2026 was USA vs the
 * World; those years go by conference (or, in 2026, the World team for an international player).
 */

export type Conference = "east" | "west";

type Spec = readonly [
  body: string,
  trim: string,
  inner: string,
  word: string,
  num: string,
  numOutline: string,
  pattern?: KitPattern,
  accent?: string,
];

const W = "#FFFFFF";
const K = "#111111";
const R = "#C8102E";
const B = "#0B3D91";
const LB = "#1D428A";

const kit = ([body, trim, inner, word, num, numOutline, pattern = "none", accent]: Spec): JerseyKit => ({
  body,
  trim,
  inner,
  pattern,
  ...(accent ? { accent } : {}),
  word,
  wordColor: num,
  wordOutline: numOutline,
  num,
  numOutline,
});

/** A white jersey and a colored one, the usual pair. */
const pair = (
  white: Conference,
  whiteColor: string,
  dark: string,
  darkTrim: string,
  pattern: KitPattern = "none",
): Record<Conference, Spec> => {
  const light: Spec = [W, whiteColor, darkTrim, white.toUpperCase(), whiteColor, darkTrim, pattern, darkTrim];
  const other: Conference = white === "east" ? "west" : "east";
  const darkKit: Spec = [dark, darkTrim, W, other.toUpperCase(), W, darkTrim, pattern, darkTrim];
  return white === "east" ? { east: light, west: darkKit } : { west: light, east: darkKit };
};

/** The late-'90s set designed for the years the stars wore their own teams' uniforms (1997-2002). */
const OWN_KITS = pair("east", B, B, R, "panels");

const SEASONS: Record<number, Record<Conference, Spec>> = {
  // The first games: a white jersey with blue and its inverse, stars only (no East or West until the late 1950s).
  1951: { east: [W, LB, LB, "★ ★ ★", LB, W, "stars", LB], west: [LB, W, LB, "★ ★ ★", W, K, "stars", W] },
  1958: pair("east", LB, LB, W, "stars"),
  1967: pair("east", "#003DA5", "#FDB927", "#003DA5"), // San Francisco: the Warriors' "The City" colors
  1968: pair("east", "#F58426", "#006BB6", "#F58426"), // Madison Square Garden: Knicks-styled
  1969: pair("east", R, B, R),
  1970: pair("east", R, B, R), // Philadelphia
  1971: pair("east", "#00843D", "#00843D", "#FFC72C"), // San Diego: the Rockets' green and gold
  1972: pair("east", "#552583", "#FDB927", "#552583"), // the Forum: Lakers-styled
  1973: pair("east", "#CE1141", "#CE1141", K), // Chicago
  1974: pair("east", "#00653A", "#00653A", "#FFC200"), // Seattle
  1975: pair("east", "#1D1160", "#1D1160", "#E56020"), // Phoenix: Suns-styled
  1976: pair("east", R, B, R), // Philadelphia, the Bicentennial
  1977: pair("east", "#00471B", "#00471B", R), // Milwaukee: Bucks flavor
  1978: pair("east", R, B, R, "flag"), // Atlanta: stars and stripes from the shoulder
  1979: pair("east", R, R, B, "sash"), // Detroit: the year it went diagonal
  1980: pair("east", R, R, B, "flag"), // Landover: Bullets-styled stripes across the chest
  1981: pair("east", B, B, R),
  1982: pair("east", R, R, B),
  1983: pair("east", B, B, R, "stars"), // simple, multicolored stars
  // 1985-90: the host conference in white, the visitors in blue (1985) then red.
  1985: pair("east", B, B, R),
  1986: pair("west", B, R, B),
  1987: pair("west", B, R, B),
  1988: pair("east", B, R, B),
  1989: pair("west", B, R, B),
  1990: pair("east", B, R, B),
  // 1991-94: glitzy, a star behind each number; the visitors alternated blue and red.
  1991: pair("east", R, B, R, "stars"),
  1992: pair("east", B, R, B, "stars"),
  1993: pair("west", R, B, R, "stars"),
  1994: pair("west", B, R, B, "stars"),
  // Phoenix, home white and away purple, a southwestern pattern.
  1995: {
    west: [W, "#5A2D81", "#E56020", "WEST", "#5A2D81", "#E56020", "zig", "#5A2D81"],
    east: ["#5A2D81", "#E56020", W, "EAST", W, "#E56020", "zig", "#00A3AD"],
  },
  // San Antonio, home white and away aqua, fiesta colors.
  1996: {
    west: [W, "#00A3AD", "#5B2C83", "WEST", "#00A3AD", "#5B2C83", "zig", "#00A3AD"],
    east: ["#00A3AD", "#5B2C83", W, "EAST", W, "#5B2C83", "zig", "#F28C28"],
  },
  1997: OWN_KITS,
  2003: pair("east", B, B, R), // Atlanta: the 1985 design returned
  2004: pair("west", B, B, R, "sash"), // Los Angeles: diagonal lettering; WEST in blue on white, EAST in white on blue
  2005: {
    west: [W, R, R, "WEST", R, B, "stars", R],
    east: [B, R, W, "EAST", W, R, "stars", R],
  },
  2006: {
    west: [W, R, R, "WEST", R, B],
    east: [W, B, B, "EAST", B, W, "panels", B],
  },
  2007: {
    west: [W, R, R, "WEST", R, B],
    east: [B, "#A7A9AC", W, "EAST", "#A7A9AC", K],
  },
  2008: {
    west: [W, R, "#FFB81C", "WEST", R, "#FFB81C", "panels", "#FFB81C"],
    east: [B, "#A7A9AC", W, "EAST", W, B, "panels", "#A7A9AC"],
  },
  2009: {
    west: [R, "#FFB81C", W, "WEST", W, "#7A0019", "flames", "#F57F20"],
    east: ["#13294B", "#00A3AD", W, "EAST", W, "#00A3AD", "none"],
  },
  2010: pair("east", B, R, B, "stars"), // Dallas: neither team in white
  2011: { west: [R, W, B, "WEST", W, B], east: [B, W, R, "EAST", W, R] },
  2012: { west: [R, W, B, "WEST", W, B], east: [B, W, R, "EAST", W, R] },
  2013: { west: [R, W, B, "WEST", W, B], east: [B, W, R, "EAST", W, R] },
  2014: { west: [R, W, B, "WEST", W, B], east: [B, W, R, "EAST", W, R] },
  // New York: minimalist, black for the West and white for the East.
  2015: { west: [K, W, K, "WEST", W, K], east: [W, K, W, "EAST", K, W] },
  // Toronto: classic red, white and blue.
  2016: { west: [R, W, B, "WEST", W, B], east: [B, W, R, "EAST", W, R] },
  // New Orleans: the West in dark gray, the East in light gray.
  2017: { west: ["#3A3D42", W, K, "WEST", W, K], east: ["#C4C8CC", K, W, "EAST", K, W] },
  // 2018-23: drafted teams in black and white, then color; by conference here.
  2018: { west: [K, W, K, "ALL-STAR", W, K], east: [W, K, W, "ALL-STAR", K, W] },
  2019: { west: [K, R, B, "ALL-STAR", W, R], east: [W, B, R, "ALL-STAR", K, R] },
  // Chicago: transit-line colors and pinstripes, Team LeBron in blue, Team Giannis in red.
  2020: {
    west: [B, W, R, "ALL-STAR", W, R, "pins", "#5BA3D9"],
    east: [R, W, B, "ALL-STAR", W, B, "pins", "#F28C9B"],
  },
  2021: { west: [B, W, R, "ALL-STAR", W, R], east: [R, W, B, "ALL-STAR", W, B] },
  2022: { west: [K, "#C4CED4", W, "ALL-STAR", W, K], east: [W, K, "#C4CED4", "ALL-STAR", K, W] },
  // Salt Lake City: gradients of the Utah evening sky and the red rock.
  2023: {
    west: ["#1A3A6B", "#0A1A33", W, "ALL-STAR", W, "#0A1A33", "halftone", "#0A1A33"],
    east: ["#E2552B", "#FFB81C", W, "ALL-STAR", W, "#8C1D18", "halftone", "#FFB81C"],
  },
  // Indianapolis: red and blue in darker hues, a racing stripe.
  2024: { west: ["#8C1D2E", W, K, "WEST", W, K, "band", K], east: ["#13294B", W, R, "EAST", W, R, "band", R] },
  2025: { west: [R, W, B, "ALL-STAR", W, B], east: [B, W, R, "ALL-STAR", W, R] },
  // Los Angeles: USA Stars (red, stars), USA Stripes (blue, stripes); the World team below.
  2026: {
    west: [R, W, B, "ALL-STARS", W, B, "stars", B],
    east: [B, W, R, "ALL-STARS", W, R, "pins", R],
  },
};

/** The World team's jersey in 2026: white with blue and green panels down the side. */
const WORLD_2026: Spec = [W, "#1D4E9E", "#2E8B57", "ALL-STARS", "#1D4E9E", "#2E8B57", "panels", "#2E8B57"];

/** The design in use in a season: its own, or the last one before it (1997-2002 designed together; 1999 too). */
function seasonSpecs(season: number): Record<Conference, Spec> {
  let s = Math.min(Math.max(season, 1951), 2026);
  while (!SEASONS[s] && s > 1951) s--;
  return SEASONS[s];
}

/** A conference's All-Star jersey in a season; `world` for 2026's international players. */
export function allStarKit(season: number, conference: Conference, world = false): JerseyKit {
  if (world && season >= 2026) return kit(WORLD_2026);
  return kit(seasonSpecs(season)[conference]);
}

/** The teams that switched conference, by the seasons they were in the other one. */
const SWITCHED: Record<string, { conference: Conference; from?: number; to?: number }[]> = {
  Bulls: [{ conference: "west", to: 1980 }],
  Bucks: [{ conference: "west", to: 1980 }],
  Spurs: [{ conference: "east", from: 1977, to: 1980 }],
  Rockets: [{ conference: "east", from: 1973, to: 1980 }],
  Pistons: [{ conference: "west", to: 1978 }],
  Hawks: [{ conference: "west", to: 1970 }],
  Royals: [{ conference: "east" }],
  Kings: [{ conference: "east", to: 1972 }],
  Pacers: [{ conference: "west", to: 1979 }],
  Magic: [{ conference: "west", from: 1991, to: 1991 }],
  // New Orleans: East its first two seasons, then West.
  Hornets: [{ conference: "west", from: 2005, to: 2013 }],
};

const WEST = new Set([
  "Lakers",
  "Warriors",
  "Suns",
  "Spurs",
  "Rockets",
  "Mavericks",
  "Jazz",
  "Nuggets",
  "Thunder",
  "SuperSonics",
  "Trail Blazers",
  "Clippers",
  "Kings",
  "Timberwolves",
  "Grizzlies",
  "Pelicans",
  "Oaks",
  "Stars",
  "Chaparrals",
  "Muskies",
]);

/** The conference a team played in in a season. */
export function conferenceOf(team: string, season: number | undefined): Conference {
  const year = season ?? 9999;
  for (const s of SWITCHED[team] ?? []) if ((s.from ?? 0) <= year && year <= (s.to ?? 9999)) return s.conference;
  return WEST.has(team) ? "west" : "east";
}

/** Players who were on the World team in 2026 (born outside the USA): the locker's 2025-26 jerseys. */
export const WORLD_2026_PLAYERS: ReadonlySet<number> = new Set([162, 43, 279]);
