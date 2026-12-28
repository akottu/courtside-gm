/**
 * The lettering on locker jerseys: each font a free look-alike of what that jersey really wore (NBA teams' lettering
 * is their own and isn't for sale), lightened for small jerseys (scripts/fonts, src/app/fonts/jerseyFonts.ts).
 *
 * - A team's jerseys wear its era's font: a '71 Bucks jersey the rounded 70s block, a '21 one the tall modern face.
 *   Home, road, alternate and City share it.
 * - Every NBA Cup jersey wears the one Cup font; All-Star jerseys the classic block.
 * - Colors jerseys belong to no team and wear the house font; each Premium design has a font that suits it.
 */

export const JERSEY_FONTS = [
  "classic",
  "rounded",
  "retro",
  "slant",
  "italic",
  "square",
  "wide",
  "angled",
  "condensed",
  "tall",
  "block",
  "rough",
  "comic",
  "brush",
  "soft",
  "deco",
  "western",
  "euro",
  "tight",
  "racer",
  "stencil",
  "fat",
] as const;
export type JerseyFont = (typeof JERSEY_FONTS)[number];

/** The varsity block with small serifs: the classic NBA jersey (Celtics, Bulls, Lakers, Knicks). */
export const DEFAULT_JERSEY_FONT: JerseyFont = "classic";
/** Colors jerseys: Courtside GM's own lettering. */
export const COLORS_FONT: JerseyFont = "square";
/** Every team's NBA Cup jersey. */
export const CUP_FONT: JerseyFont = "stencil";

/** Each Premium design's font, by its id (nameColors PREMIUM_NAMES, lowercased). */
export const PREMIUM_FONTS: Record<string, JerseyFont> = {
  inferno: "brush",
  glacier: "stencil",
  aurora: "racer",
  sunset: "retro",
  dynasty: "classic",
  watermelon: "fat",
  cottoncandy: "soft",
  citrus: "rounded",
  deepsea: "tight",
  canyon: "western",
  neon: "wide",
  emerald: "tall",
  prism: "deco",
  thunder: "italic",
  champagne: "euro",
  fireice: "angled",
};

/** Each team's font by era (src/domain/players/jerseyEras labels); a team or era left out wears the classic block. */
export const ERA_FONTS: Record<string, Record<string, JerseyFont>> = {
  "76ers": { "Answer era": "square" },
  Suns: {
    Classic: "western",
    Sunburst: "deco",
    "Seven seconds": "wide",
    Modern: "square",
    "Sunburst returns": "deco",
  },
  Warriors: { "Golden State": "rounded", Thunder: "comic", Dubs: "rounded" },
  Bucks: { Classic: "rounded", Purple: "slant", Hunter: "square", "Cream City": "tall" },
  // Eurostile since the move to San Antonio.
  Spurs: { Iceman: "euro", Fiesta: "euro", "Big Fundamental": "euro" },
  Pacers: { ABA: "retro", Pinstripes: "slant", Reggie: "italic", Modern: "block" },
  Pistons: { Teal: "brush", Modern: "condensed" },
  Rockets: { "Clutch City": "racer", Pinstripes: "wide", Modern: "square", "Ketchup and mustard": "racer" },
  Heat: { Original: "angled", "Heat culture": "angled", Modern: "angled" },
  Jazz: { "Music note": "soft", Mountain: "square", "Green and gold": "block", "Black and yellow": "tall" },
  Nuggets: {
    Miner: "rounded",
    "Rainbow skyline": "soft",
    Mountains: "italic",
    "Powder blue": "square",
    "Mile High": "tall",
  },
  Thunder: { Thunder: "tight" },
  SuperSonics: { Classic: "block", "Space Needle": "italic" },
  Hawks: {
    "Human Highlight Film": "rounded",
    "Hawk wings": "italic",
    "Navy trim": "square",
    Torch: "angled",
    Legacy: "tall",
  },
  Nets: { "ABA Nets": "retro", "Kidd era": "square", Brooklyn: "tall" },
  Cavaliers: { "Blue and orange": "slant", Splash: "italic", Modern: "square", "Let 'Em Know": "angled" },
  Magic: { Pinstripes: "slant", Stars: "italic", Superman: "square", Modern: "block" },
  Clippers: { Modern: "condensed", "Intuit Dome": "block" },
  Mavericks: { Classic: "rounded", Dirk: "condensed", Luka: "condensed" },
  Timberwolves: { Treeline: "rough", Blue: "square", Modern: "angled" },
  "Trail Blazers": { "Rip City": "slant", Modern: "condensed" },
  Raptors: { Dino: "comic", Claw: "italic", "We the North": "angled" },
  Kings: { "Greatest Show": "square", Purple: "condensed" },
  Grizzlies: { Vancouver: "brush", "Grit and Grind": "square", "Beale Street": "angled" },
  Hornets: { Charlotte: "slant", "New Orleans": "square", "Buzz City": "angled" },
  Wizards: { Bronze: "wide" },
  Pelicans: { Pelicans: "tall" },
  Bobcats: { "Bobcats orange": "square", "Bobcats blue": "square", Cats: "square" },
  Braves: { Buffalo: "rounded" },
  // The movie teams, in their films' look; Harlem, Hickory, Western University and Big State keep the classic block.
  "Flint Tropics": { Tropics: "retro" }, // Semi-Pro: the 1976 ABA
  "Venice Beach": { "Venice Beach": "slant" }, // White Men Can't Jump, 1992
  Monstars: { Monstars: "comic" },
  "Toon Squad": { "Toon Squad": "comic" },
  "Goon Squad": { "Goon Squad": "angled" }, // Space Jam 2's digital Serververse
  Beavers: { Beavers: "rounded" }, // Teen Wolf, 1985
  Knights: { "Los Angeles": "square" }, // Like Mike, 2002
  // The celebrity game: an event jersey, in the house font.
  Celebrity: { "All-Star Celebrity": "square" },
};

/** ABA teams: every era in the retro script of the red, white and blue ball. */
const ABA_TEAMS = new Set([
  "Oaks",
  "Pipers",
  "Stars",
  "Colonels",
  "Squires",
  "Cougars",
  "Chaparrals",
  "Spirits",
  "Conquistadors",
  "Floridians",
  "Amigos",
  "Muskies",
  "Pros",
  "Tams",
  "Sounds",
  "Americans",
  "Buccaneers",
  "Condors",
]);

/** The font a team wore in an era (by its jerseyEras label). */
export function eraFont(team: string, era: string): JerseyFont {
  if (ABA_TEAMS.has(team)) return "retro";
  return ERA_FONTS[team]?.[era] ?? DEFAULT_JERSEY_FONT;
}
