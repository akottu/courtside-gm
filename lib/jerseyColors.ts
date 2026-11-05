import { colorsForPlayer, type TeamColors } from "./teamColors";

// Jersey colors and shape, shared by the in-game jerseys and the share cards.

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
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

// A sleeveless basketball jersey: straps, a scooped neck, armholes, flat hem.
export const JERSEY_PATH =
  "M31 12 L41 12 Q50 27 59 12 L69 12 Q69 29 80 33 L80 88 Q50 92 20 88 L20 33 Q31 29 31 12 Z";


/** Body and trim/number colors for a player's jersey. */
// teams[0] is the jersey team (see Player.teams); `name` is accepted for callers' convenience.
export function jerseyColors(teams: string[] | undefined, name?: string): { body: string; trim: string } {
  void name;
  const colors = colorsForPlayer(teams);
  return { body: bodyColor(colors), trim: trimColor(colors) };
}
