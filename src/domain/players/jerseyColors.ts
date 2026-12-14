import type { JerseyDetail } from "./jerseyDesigns";
import { colorsForPlayer, type TeamColors } from "./teamColors";
import { jerseyEra, KITS, TEAM_KITS, type Kit } from "./jerseyEras";

// Jersey colors and shape, shared by the in-game jerseys and the share cards.

function hexToRgb(hex: string): [number, number, number] {
  // A lifted body (bodyColor) is written rgb(r, g, b).
  const rgb = hex.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mix(hex: string, towards: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const blend = (c: number, t: number) => Math.round(c + (t - c) * amount);
  return `rgb(${blend(r, towards[0])}, ${blend(g, towards[1])}, ${blend(b, towards[2])})`;
}

const WHITE: [number, number, number] = [255, 255, 255];

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Trim and number color: the team's secondary when it reads against the
 * jersey body, otherwise white or near-black, whichever contrasts more.
 */
function trimColor({ primary, secondary }: TeamColors): string {
  // Secondary has to read against the jersey and against the card's near-black
  // background (the Bulls' black trim would vanish there).
  if (contrastRatio(primary, secondary) >= 2.2 && relativeLuminance(secondary) >= 0.03) return secondary;
  return relativeLuminance(primary) > 0.35 ? "#111111" : "#FFFFFF";
}

/** Very dark jerseys (Nets, Nuggets, Pelicans) get lifted slightly off the card's near-black. */
function bodyColor({ primary }: TeamColors): string {
  return relativeLuminance(primary) < 0.03 ? mix(primary, WHITE, 0.12) : primary;
}

/** A head coach's suit: charcoal, whatever his team (CoachBadge). */
export const SUIT = "#262B36";
/** How far a team color has to stand off the suit to show on it. */
const SUIT_CONTRAST = 1.4;

/**
 * A head coach's suit colors: his tie and the suit's edge in his team's jersey color, the pocket square in its trim.
 * A color that would vanish on the charcoal (the Spurs' black, the Pacers' navy) gives way to the other one.
 */
export function suitColors(team: string): { tie: string; pocket: string } {
  const { body, trim } = jerseyColors([team]);
  const shows = (c: string) => contrastRatio(c, SUIT) >= SUIT_CONTRAST;
  const tie = shows(body) ? body : trim;
  const other = tie === body ? trim : body;
  return { tie, pocket: shows(other) ? other : tie };
}

// A sleeveless basketball jersey: straps, a scooped neck, armholes, flat hem.
export const JERSEY_PATH = "M31 12 L41 12 Q50 27 59 12 L69 12 Q69 29 80 33 L80 88 Q50 92 20 88 L20 33 Q31 29 31 12 Z";

export interface JerseyLook {
  body: string;
  /** Outline color. */
  trim: string;
  /** Number color (defaults to the trim). */
  number: string;
  /** Optional second piping color, drawn inside the outline. */
  inner?: string;
  /** The team's signature detail (src/domain/players/jerseyDesigns.ts); none for older teams. */
  detail?: JerseyDetail;
  /** A dark edge around the number, where the detail runs behind it. */
  numberOutline?: string;
}

/**
 * Three-color team looks: the body, the outline, and an inner
 * piping stripe (also used for the side panels), plus the number color.
 * Built from each team's real jersey rather than an automatic rule, so the
 * Sixers get red piping on blue, the Heat and Bulls black-and-white piping
 * on two different reds, and so on. Teams not listed fall back to the rule.
 * Team cosmetics (name colors, headers) are built from these
 * (teamPalette); the jerseys themselves are the teams' kits by era
 * (src/domain/players/jerseyEras.ts).
 */
const TEAM_LOOKS: Record<string, JerseyLook> = {
  Hawks: { body: "#E03A3E", trim: "#FFFFFF", inner: "#C1D32F", number: "#FFFFFF" },
  Celtics: { body: "#007A33", trim: "#FFFFFF", inner: "#BA9653", number: "#FFFFFF" },
  Nets: { body: "#232323", trim: "#FFFFFF", inner: "#8A8D8F", number: "#FFFFFF" },
  Hornets: { body: "#00788C", trim: "#FFFFFF", inner: "#1D1160", number: "#FFFFFF" },
  Bulls: { body: "#CE1141", trim: "#FFFFFF", inner: "#0A0A0A", number: "#FFFFFF" },
  Cavaliers: { body: "#860038", trim: "#FDBB30", inner: "#041E42", number: "#FDBB30" },
  Mavericks: { body: "#00538C", trim: "#B8C4CA", inner: "#002B5E", number: "#FFFFFF" },
  Nuggets: { body: "#0E2240", trim: "#FEC524", inner: "#8B2131", number: "#FEC524" },
  Pistons: { body: "#1D42BA", trim: "#C8102E", inner: "#FFFFFF", number: "#FFFFFF" },
  Warriors: { body: "#1D428A", trim: "#FFC72C", inner: "#FFFFFF", number: "#FFC72C" },
  Rockets: { body: "#CE1141", trim: "#C4CED4", inner: "#0A0A0A", number: "#FFFFFF" },
  Pacers: { body: "#002D62", trim: "#FDBB30", inner: "#BEC0C2", number: "#FDBB30" },
  Clippers: { body: "#C8102E", trim: "#FFFFFF", inner: "#1D428A", number: "#FFFFFF" },
  Lakers: { body: "#552583", trim: "#FDB927", inner: "#FFFFFF", number: "#FDB927" },
  Grizzlies: { body: "#5D76A9", trim: "#F5B112", inner: "#12173F", number: "#FFFFFF" },
  Heat: { body: "#98002E", trim: "#FFFFFF", inner: "#0A0A0A", number: "#FFFFFF" },
  Bucks: { body: "#00471B", trim: "#EEE1C6", inner: "#0077C0", number: "#EEE1C6" },
  Timberwolves: { body: "#0C2340", trim: "#78BE20", inner: "#236192", number: "#FFFFFF" },
  Pelicans: { body: "#0C2340", trim: "#B4975A", inner: "#C8102E", number: "#FFFFFF" },
  Knicks: { body: "#006BB6", trim: "#F58426", inner: "#FFFFFF", number: "#FFFFFF" },
  Thunder: { body: "#007AC1", trim: "#EF3B24", inner: "#FDBB30", number: "#FFFFFF" },
  Magic: { body: "#0077C0", trim: "#C4CED4", inner: "#0A0A0A", number: "#FFFFFF" },
  "76ers": { body: "#006BB6", trim: "#ED174C", inner: "#FFFFFF", number: "#FFFFFF" },
  Suns: { body: "#1D1160", trim: "#E56020", inner: "#F9AD1B", number: "#FFFFFF" },
  "Trail Blazers": { body: "#E03A3E", trim: "#FFFFFF", inner: "#0A0A0A", number: "#FFFFFF" },
  Kings: { body: "#5A2D81", trim: "#A2AAAD", inner: "#0A0A0A", number: "#FFFFFF" },
  Spurs: { body: "#C4CED4", trim: "#FFFFFF", inner: "#0A0A0A", number: "#0A0A0A" },
  Raptors: { body: "#CE1141", trim: "#B4975A", inner: "#0A0A0A", number: "#FFFFFF" },
  Jazz: { body: "#4D2A82", trim: "#00A9B7", inner: "#C77E3A", number: "#FFFFFF" },
  Wizards: { body: "#002B5C", trim: "#E31837", inner: "#FFFFFF", number: "#FFFFFF" },
  SuperSonics: { body: "#006B3C", trim: "#FFC200", inner: "#FFFFFF", number: "#FFC200" },
  Bullets: { body: "#CE1141", trim: "#FFFFFF", inner: "#002B5C", number: "#FFFFFF" },
  Royals: { body: "#003DA5", trim: "#FFFFFF", inner: "#C8102E", number: "#FFFFFF" },
  Braves: { body: "#002B5C", trim: "#F58426", inner: "#FFFFFF", number: "#FFFFFF" },
  Nationals: { body: "#003DA5", trim: "#FFFFFF", inner: "#C8102E", number: "#FFFFFF" },
  Bobcats: { body: "#F9423A", trim: "#FFFFFF", inner: "#008CA8", number: "#FFFFFF" },
};

const teamOf = (teams: string[] | undefined) => teams?.[0]?.split("/")[0].trim();

/** A team's three colors for its cosmetics (name colors, headers): the team look, before jersey designs. */
export function teamPalette(team: string): JerseyLook {
  return TEAM_LOOKS[team] ?? ruleLook(colorsForPlayer([team]));
}

function ruleLook(colors: TeamColors): JerseyLook {
  const trim = trimColor(colors);
  // Third color for untuned teams: white piping, unless the outline already is.
  const inner = trim.toUpperCase() === "#FFFFFF" ? colors.secondary : "#FFFFFF";
  return { body: bodyColor(colors), trim, number: trim, inner };
}

/**
 * A player's jersey: colors and detail. teams[0] is the jersey team (see Player.teams). Every team in the player
 * data has kits by era (src/domain/players/jerseyEras.ts): it wears its look for the season, in the kit asked for
 * ("home", "away", "alt"), or its free kit for anything else. A team with no kits (none in the data) wears a plain
 * jersey in its colors.
 */
export function jerseyColors(
  teams: string[] | undefined,
  name?: string,
  colorway?: string,
  season?: number,
): JerseyLook {
  void name;
  // "SuperSonics/Thunder" style entries use the first name, like colorsForTeam.
  const team = teamOf(teams);
  const era = team ? jerseyEra(team, season) : null;
  if (era) {
    const { free } = TEAM_KITS[team!];
    const { name: _kitName, ...look } =
      era.kits[(KITS as readonly string[]).includes(colorway ?? "") ? (colorway as Kit) : free];
    void _kitName;
    return look;
  }
  return (team && TEAM_LOOKS[team]) || ruleLook(colorsForPlayer(teams));
}
