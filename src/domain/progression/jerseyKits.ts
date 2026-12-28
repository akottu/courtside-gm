import { jerseyEra, TEAM_KITS, type KitLook } from "@/domain/players/jerseyEras";
import type { JerseyVariant } from "@/domain/players/jerseyCatalog";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { JERSEY_AVATAR_PREFIX, jerseyKey } from "@/domain/players/jerseyAvatar";
import { contrast } from "./courtPaint";
import type { Tier } from "./cosmeticTiers";
import { COSMETIC_TEAMS } from "./franchises";
import { PREMIUM_NAMES, SOLID_NAMES } from "./nameColors";
import { allStarKit, conferenceOf, WORLD_2026_PLAYERS } from "./allStarJerseys";
import { eraKitsFor, LEGEND_CITY, LEGEND_KITS } from "./legendKits";
import { courtLook } from "./courtStyles";
import { COLORS_FONT, CUP_FONT, eraFont, PREMIUM_FONTS, type JerseyFont } from "./jerseyFonts";

/**
 * The locker's jerseys and how each looks at each tier (drawn by components/ui/JerseyArt).
 *
 * - **Colors** (the twelve solids, "c-SKY"): the number alone; the tiers are five looks in
 *   the jersey's color and its dark shade: side panels, halftone hem, chest band, sash, pinstripes.
 * - **Premium** (the sixteen gradients, "p-inferno"): the GM's name arched over the number; one side-to-side
 *   gradient runs through the whole jersey (every part shows the color where it sits), and the tiers are the Colors
 *   looks in it: gradient panels, gradient halftone, gradient chest band, gradient sash, then blackout.
 * - **Teams** (the locker's 32, "t-LAL"): today's team jerseys with the GM's number; I Home, II Road, III
 *   Alternate, IV City, V All-Star.
 * - **Legends** (the jerseys rated 90+, by key: "12" Kobe's Lakers #24): the same five, from his season: his era's
 *   home, road and alternate (src/domain/players/jerseyEras, corrected by legendKits), its City jersey, and that
 *   season's All-Star jersey for his conference (allStarJerseys).
 *
 * A team name or a GM's name is arched over the number, in the jersey's font (jerseyFonts): a team's era's, the Cup's,
 * the house font on Colors, each Premium design's own.
 */

export type KitPattern =
  "none" | "panels" | "halftone" | "band" | "sash" | "pins" | "zig" | "flames" | "stars" | "flag";

/** A color slot painted with the jersey's gradient (Premium). */
export const GRADIENT = "gradient";
/** The arched word that is the GM's own name (Premium). */
export const NAME_MARK = "{name}";

export interface JerseyKit {
  /** A color, or GRADIENT. */
  body: string;
  /** The side-to-side gradient every GRADIENT slot shows. */
  gradient?: readonly string[];
  trim: string;
  inner?: string;
  pattern: KitPattern;
  /** The pattern's color (or GRADIENT). */
  accent?: string;
  /** The word arched over the number (a team name, EAST or WEST, or NAME_MARK); none on Colors. */
  word?: string;
  wordColor: string;
  wordOutline: string;
  num: string;
  numOutline: string;
  /** The lettering's font (jerseyFonts); the classic block when left out. */
  font?: JerseyFont;
}

export type JerseyKind = "colors" | "premium" | "teams" | "legend";

const COLOR_PREFIX = "c-";
const PREMIUM_PREFIX = "p-";
const TEAM_PREFIX = "t-";

export const COLOR_JERSEY_IDS: readonly string[] = SOLID_NAMES.map(([id]) => `${COLOR_PREFIX}${id}`);
export const PREMIUM_JERSEY_IDS: readonly string[] = PREMIUM_NAMES.map(
  ([id]) => `${PREMIUM_PREFIX}${id.toLowerCase()}`,
);
export const TEAM_JERSEY_IDS: readonly string[] = COSMETIC_TEAMS.map((t) => `${TEAM_PREFIX}${t.id}`);

const LEGEND_KEYS = new Map(JERSEYS.map((v) => [v.key, v]));
const SOLID = new Map(SOLID_NAMES.map(([id, label, color, dark]) => [`${COLOR_PREFIX}${id}`, { label, color, dark }]));
const PREMIUM = new Map(
  PREMIUM_NAMES.map(([id, label, colors]) => [`${PREMIUM_PREFIX}${id.toLowerCase()}`, { label, colors }]),
);
const TEAM = new Map(COSMETIC_TEAMS.map((t) => [`${TEAM_PREFIX}${t.id}`, t]));

/** What kind of jersey a key is, or null for none. */
export function jerseyKind(key: string | null | undefined): JerseyKind | null {
  if (!key) return null;
  if (SOLID.has(key)) return "colors";
  if (PREMIUM.has(key)) return "premium";
  if (TEAM.has(key)) return "teams";
  if (LEGEND_KEYS.has(key)) return "legend";
  return null;
}

/** A Colors, Premium or Teams jersey's name in the locker ("Sky Hook", "Inferno", "Lakers"). */
export function designedJerseyLabel(key: string): string | undefined {
  return SOLID.get(key)?.label ?? PREMIUM.get(key)?.label ?? TEAM.get(key)?.team;
}

/** What each tier is, by kind, for the locker. */
export const JERSEY_TIER_NAMES: Record<JerseyKind, Record<Tier, string>> = {
  colors: { 1: "side panels", 2: "halftone hem", 3: "chest band", 4: "sash", 5: "pinstripes" },
  premium: {
    1: "gradient panels",
    2: "gradient halftone",
    3: "gradient chest band",
    4: "gradient sash",
    5: "blackout",
  },
  teams: { 1: "home", 2: "road", 3: "alternate", 4: "City", 5: "Cup" },
  legend: { 1: "home", 2: "road", 3: "alternate", 4: "City", 5: "All-Star" },
};

const COLOR_PATTERNS: Record<Tier, KitPattern> = { 1: "panels", 2: "halftone", 3: "band", 4: "sash", 5: "pins" };

const W = "#FFFFFF";
const K = "#141414";

/** A Colors jersey: its color with its dark shade, the number in white (dark on a pale color, except on the chest
 *  band, which is the dark shade). */
function colorsKit(color: string, dark: string, tier: Tier): JerseyKit {
  const pale = contrast(W, color) < 2 && COLOR_PATTERNS[tier] !== "band";
  return {
    body: color,
    trim: pale ? dark : W,
    inner: dark,
    pattern: COLOR_PATTERNS[tier],
    accent: dark,
    wordColor: W,
    wordOutline: dark,
    num: pale ? dark : W,
    numOutline: pale ? W : dark,
    font: COLORS_FONT,
  };
}

/** A Premium jersey: black with the gradient in the tier's look and on the trim; blackout puts it on the name and
 *  number too. */
function premiumKit(colors: readonly string[], tier: Tier, font: JerseyFont | undefined): JerseyKit {
  const blackout = tier === 5;
  return {
    body: K,
    gradient: colors,
    trim: GRADIENT,
    pattern: COLOR_PATTERNS[tier],
    accent: GRADIENT,
    word: NAME_MARK,
    wordColor: blackout ? GRADIENT : W,
    wordOutline: K,
    num: blackout ? GRADIENT : W,
    numOutline: K,
    ...(font ? { font } : {}),
  };
}

/** The word on a team's jerseys: its nickname ("LAKERS", "BLAZERS"). */
function teamWord(team: string): string {
  const t = team.split("/")[0].trim();
  return (t === "Trail Blazers" ? "Blazers" : t).toUpperCase();
}

const cityOf = (team: string) => COSMETIC_TEAMS.find((t) => t.team === team)?.city;

/** A team's kit as a jersey: its colors and detail, the team name arched over the number. */
function fromKitLook(look: KitLook, team: string, word = teamWord(team)): JerseyKit {
  const d = look.detail;
  const pattern: KitPattern =
    d?.kind === "pinstripes"
      ? "pins"
      : d?.kind === "sidePanels" || d?.kind === "sideStripes" || d?.kind === "fiestaStripes"
        ? "panels"
        : d?.kind === "shoulderSash"
          ? "sash"
          : d?.kind === "starBand" || d?.kind === "rainbowBand"
            ? "band"
            : "none";
  const accent =
    d && "color" in d
      ? d.color
      : d?.kind === "sideStripes"
        ? d.outer
        : d?.kind === "shoulderSash"
          ? d.wide
          : look.inner;
  const outline =
    look.numberOutline ?? (look.trim.toUpperCase() === look.number.toUpperCase() ? (look.inner ?? K) : look.trim);
  return {
    body: look.body,
    trim: look.trim,
    ...(look.inner ? { inner: look.inner } : {}),
    pattern,
    ...(accent ? { accent } : {}),
    word,
    wordColor: look.number,
    wordOutline: outline,
    num: look.number,
    numOutline: outline,
  };
}

/** A City jersey designed for an era with none of its own: black, in the team's colors, the city's name on it. */
function designedCity(home: KitLook, away: KitLook, team: string): JerseyKit {
  const primary = away.body.toUpperCase() === W ? home.body : away.body;
  const second = primary.toUpperCase() === home.trim.toUpperCase() ? (home.inner ?? W) : home.trim;
  return {
    body: K,
    trim: primary,
    inner: second,
    pattern: "pins",
    accent: primary,
    word: (cityOf(team) ?? team).toUpperCase(),
    wordColor: primary,
    wordOutline: second,
    num: primary,
    numOutline: second,
  };
}

/**
 * A team or legend jersey's five tiers: its era's home, road and alternate kits (or legendKits' corrections), the
 * era's City jersey (or the season's, for a legend whose own is known), and the season's All-Star jersey.
 */
function teamTier(
  team: string,
  season: number | undefined,
  tier: Tier,
  opts: { world?: boolean; legendKey?: string; allStarSeason?: number } = {},
): JerseyKit {
  const era = jerseyEra(team, season);
  if (!era || !TEAM_KITS[team]) return colorsKit("#3A3D42", K, 1);
  const fix = eraKitsFor(LEGEND_KITS[`${team}|${era.label}`], season);
  if (tier === 5) {
    const year = opts.allStarSeason ?? season ?? 2024;
    return allStarKit(year, conferenceOf(team, year), opts.world);
  }
  // Home, road, alternate and City all wear the era's font.
  const font = eraFont(team, era.label);
  if (tier === 4)
    return {
      ...((opts.legendKey && LEGEND_CITY[opts.legendKey]) ||
        (season === undefined ? fix?.teamsCity : undefined) ||
        fix?.city ||
        designedCity(era.kits.home, era.kits.away, team)),
      font,
    };
  const which = tier === 1 ? "home" : tier === 2 ? "away" : "alt";
  return { ...(fix?.[which] ?? fromKitLook(era.kits[which], team)), font };
}

/**
 * A team's NBA Cup jersey, matched to its Cup court (courtStyles, tier IV): at the 2025 Cup the home team wore the
 * jersey in its court's apron color. The apron's color for the body, its wordmark and ink for the word and number, the
 * painted floor's color down the sides.
 */
function cupKit(teamId: string, team: string): JerseyKit {
  const cup = courtLook(teamId, 4);
  if (!cup) return teamTier(team, undefined, 3);
  const floor = cup.floorColor ?? cup.key;
  return {
    body: cup.apron.color,
    trim: cup.apron.ink,
    inner: floor,
    pattern: "panels",
    accent: floor,
    word: cup.apron.text || teamWord(team),
    wordColor: cup.apron.ink,
    wordOutline: floor,
    num: cup.apron.ink,
    numOutline: floor,
    font: CUP_FONT,
  };
}

/**
 * The jersey a player wears on his card: one of his team's real kits of that season, picked by `seed` (his name and
 * season) so he always wears the same one and a board isn't all one color: home, road or alternate, and from 2017-18
 * the City too. Null for a team with no kits (the movie teams).
 */
export function playerKit(team: string | undefined, season: number | undefined, seed: string): JerseyKit | null {
  if (!team || !jerseyEra(team, season)) return null;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const tiers: Tier[] = season !== undefined && season >= 2018 ? [1, 2, 3, 4] : [1, 2, 3];
  return teamTier(team, season, tiers[h % tiers.length]);
}

/** A legend jersey's look at a tier, with his number. */
function legendKit(v: JerseyVariant, tier: Tier): JerseyKit {
  return teamTier(v.team, v.season, tier, {
    world: (v.season ?? 0) >= 2026 && WORLD_2026_PLAYERS.has(v.playerId),
    legendKey: v.key,
  });
}

/** Any locker jersey's look at a tier (a legend's by its key). Null for a key that isn't one. */
export function jerseyKit(key: string, tier: Tier): JerseyKit | null {
  const solid = SOLID.get(key);
  if (solid) return colorsKit(solid.color, solid.dark, tier);
  const premium = PREMIUM.get(key);
  if (premium) return premiumKit(premium.colors, tier, PREMIUM_FONTS[key.slice(PREMIUM_PREFIX.length)]);
  const team = TEAM.get(key);
  // A team's jersey today; its tier V is its NBA Cup jersey.
  if (team) return tier === 5 ? cupKit(team.id, team.team) : teamTier(team.team, undefined, tier);
  const legend = LEGEND_KEYS.get(key);
  return legend ? legendKit(legend, tier) : null;
}

/** The number a GM's jerseys show until they pick one. */
export const DEFAULT_NUMBER = "0";

/** Whether a string is a jersey number a GM can pick: 0 to 99, or 00. */
export const isJerseyNumber = (n: unknown): n is string => typeof n === "string" && /^(00|\d|[1-9]\d)$/.test(n);

/** A Colors, Premium or Teams jersey as a picture value ("jersey:c-SKY"); a legend's has its own (jerseyAvatar). */
export const designedJerseyAvatar = (key: string): string => `${JERSEY_AVATAR_PREFIX}${key}`;

/** The locker key of the jersey a picture value shows (a legend's, or "c-SKY", "p-inferno", "t-LAL"), or null. */
export function avatarJerseyKey(avatar: string | null | undefined): string | null {
  const legend = jerseyKey(avatar);
  if (legend) return legend;
  if (!avatar?.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  const key = avatar.slice(JERSEY_AVATAR_PREFIX.length);
  const kind = jerseyKind(key);
  return kind && kind !== "legend" ? key : null;
}
