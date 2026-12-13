import type { CSSProperties } from "react";
import { jerseyAvatarPlayer, NO_AVATAR } from "@/domain/players/jerseyAvatar";
import { KITS as TEAM_KIT_NAMES, type Kit } from "@/domain/players/jerseyEras";
import { COURTS, HEADERS, type Tier } from "./premiumCosmetics";
import { NAME_EFFECTS, SLOT_TOP_TIER, tierEffects, withTier, type Slot, type UpperTier } from "./cosmeticTiers";
import { isKitKey, kitById, kitKey, KITS, pinnyAvatar, pinnyKit, type KitId } from "./practiceKits";

/**
 * What a GM shows off: their picture (a legend's jersey or a practice pinny),
 * a name color and an avatar ring, a court and a header. It all lives in
 * profiles.avatar_url, so it travels everywhere a picture already does
 * (leaderboards, standings, rankings) with no schema change:
 *
 *   "https://…", "jersey:23", "none"         a picture alone (older rows)
 *   'style:{"a":"jersey:23","c":"LAL","r":"gold"}'   picture plus extras
 *   'style:{"r":"dynasty","rt":3,"k":"BOS","h":"aurora"}'   premium: ring tier, court, header
 *   'style:{"d":"fog","r":"gold"}'   a practice kit: every slot not chosen wears the kit's default
 *   'style:{"a":"jersey:23:Lakers","u":"alt"}'   a jersey in one of its team's other kits (teamKits.ts)
 *
 * Every account has a kit (src/domain/progression/practiceKits): no slot is
 * ever empty, and a photo is never shown (the kit's pinny is). Only a value
 * with no kit (a guest, the CPU) has empty slots.
 *
 * Cosmetics are unlocked through achievements (src/domain/progression/achievements.ts);
 * premium ones are bought outright (src/domain/progression/premiumCosmetics.ts).
 */

export interface ProfileStyle {
  /** The picture: "jersey:<id>" or "pinny:<kit>" (older rows: a photo URL, "none", or null). */
  avatar: string | null;
  /** The practice kit: what every slot not chosen wears. */
  kit?: KitId;
  /** A name color id (NAME_COLORS). */
  color?: string;
  /** An avatar ring id (RINGS). */
  ring?: string;
  /** A title: the id of an unlocked achievement, worn under the name. */
  title?: string;
  /** The ring's tier past I (src/domain/progression/cosmeticTiers). */
  ringTier?: UpperTier;
  /** The name color's tier past I. */
  colorTier?: UpperTier;
  /** A jersey picture's tier past I. */
  avatarTier?: UpperTier;
  /** The jersey's kit when it isn't its team's free one: "home", "away" or "alt" (src/domain/progression/teamKits). */
  uniform?: Kit;
  /** The court behind the GM's roster (COURTS). */
  court?: string;
  /** The banner across their profile (HEADERS). */
  header?: string;
  /** The court's tier past I. */
  courtTier?: UpperTier;
  /** The header's tier past I. */
  headerTier?: UpperTier;
}

const STYLE_PREFIX = "style:";

export function parseStyle(value: string | null | undefined): ProfileStyle {
  if (!value) return { avatar: null };
  if (!value.startsWith(STYLE_PREFIX)) return { avatar: value };
  try {
    const raw = JSON.parse(value.slice(STYLE_PREFIX.length)) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    const ring = str(raw.r) && RINGS[raw.r as string] ? (raw.r as string) : undefined;
    const color = str(raw.c) && NAME_COLORS[raw.c as string] ? (raw.c as string) : undefined;
    const court = str(raw.k) && COURTS[raw.k as string] ? (raw.k as string) : undefined;
    const header = str(raw.h) && HEADERS[raw.h as string] ? (raw.h as string) : undefined;
    const kit = kitById(raw.d)?.id;
    const picked = str(raw.a) ?? null;
    // A kit's account never shows a photo or initials: anything but a jersey is its pinny.
    const avatar = kit && !jerseyAvatarPlayer(picked) && !pinnyKit(picked) ? pinnyAvatar(kit) : picked;
    // A tier only means something on something worn (and on a picture, only a jersey; never on a default).
    const tier = (slot: Slot, v: unknown, worn: unknown) =>
      worn &&
      !(typeof worn === "string" && isKitKey(worn)) &&
      typeof v === "number" &&
      Number.isInteger(v) &&
      v >= 2 &&
      v <= SLOT_TOP_TIER[slot]
        ? (v as UpperTier)
        : undefined;
    const ringTier = tier("ring", raw.rt, ring);
    const colorTier = tier("color", raw.ct, color);
    const avatarTier = tier("jersey", raw.at, jerseyAvatarPlayer(avatar));
    const uniform = jerseyAvatarPlayer(avatar) && TEAM_KIT_NAMES.includes(raw.u as Kit) ? (raw.u as Kit) : undefined;
    const courtTier = tier("court", raw.kt, court);
    const headerTier = tier("header", raw.ht, header);
    const dflt = (worn: string | undefined) => worn ?? (kit ? kitKey(kit) : undefined);
    return {
      avatar,
      ...(kit ? { kit } : {}),
      ...(dflt(color) ? { color: dflt(color) } : {}),
      ...(dflt(ring) ? { ring: dflt(ring) } : {}),
      ...(typeof raw.t === "string" && raw.t && raw.t.length <= 40 ? { title: raw.t } : {}),
      ...(ringTier ? { ringTier } : {}),
      ...(colorTier ? { colorTier } : {}),
      ...(avatarTier ? { avatarTier } : {}),
      ...(uniform ? { uniform } : {}),
      ...(dflt(court) ? { court: dflt(court) } : {}),
      ...(dflt(header) ? { header: dflt(header) } : {}),
      ...(courtTier ? { courtTier } : {}),
      ...(headerTier ? { headerTier } : {}),
    };
  } catch {
    return { avatar: null };
  }
}

export function buildStyle(style: ProfileStyle): string | null {
  const jersey = !!jerseyAvatarPlayer(style.avatar);
  const avatarTier = jersey ? style.avatarTier : undefined;
  const uniform = jersey ? style.uniform : undefined;
  if (
    !style.kit &&
    !style.color &&
    !style.ring &&
    !style.title &&
    !style.court &&
    !style.header &&
    !avatarTier &&
    !uniform
  )
    return style.avatar;
  return (
    STYLE_PREFIX +
    JSON.stringify({
      d: style.kit,
      a: style.avatar ?? undefined,
      c: style.color,
      r: style.ring,
      t: style.title,
      rt: style.ring ? style.ringTier : undefined,
      ct: style.color ? style.colorTier : undefined,
      at: avatarTier,
      u: uniform,
      k: style.court,
      h: style.header,
      kt: style.court ? style.courtTier : undefined,
      ht: style.header ? style.headerTier : undefined,
    })
  );
}
export { NO_AVATAR };

/** A GM's court with its tier, as the court is drawn ("BOS", "BOS@3"; CourtFloor). */
export const wornCourt = (style: ProfileStyle | null | undefined): string | undefined =>
  withTier(style?.court, style?.courtTier);

/**
 * The courts behind each side of a game. Given `opp` (a head-to-head game), each side has its own;
 * otherwise it's a game against the CPU, which plays on the user side's court too. `mine` is the
 * signed-in GM's court, for a page that passes no courts (their own game).
 */
export function sideCourts(
  courts: { user?: string | null; opp?: string | null } | undefined,
  mine: string | undefined,
): { user: string | undefined; opp: string | undefined } {
  const user = (courts ? courts.user : mine) ?? undefined;
  return { user, opp: courts && "opp" in courts ? (courts.opp ?? undefined) : user };
}

/** A GM's header with its tier, as the banner is drawn (HeaderBanner). */
export const wornHeader = (style: ProfileStyle | null | undefined): string | undefined =>
  withTier(style?.header, style?.headerTier);

// ---------------------------------------------------------------------------
// Name colors: one per franchise, a gradient of its three jersey colors (body,
// outline, piping), each lightened just enough to read on the dark background,
// so teams that share a main color still look different. Plus two specials.
// ---------------------------------------------------------------------------

export interface NameColor {
  label: string;
  /** A solid color, or a CSS gradient for the specials. */
  css: string;
  gradient?: boolean;
  /** The glow from tier III up, when it isn't the first color. */
  glow?: string;
}

export { FRANCHISES } from "./franchises";
import { COSMETIC_TEAMS, cosmeticTeamLook, FRANCHISES } from "./franchises";

const HISTORICAL: Record<string, string> = {
  SuperSonics: "Thunder",
  Bullets: "Wizards",
  Royals: "Kings",
  Braves: "Clippers",
  Nationals: "76ers",
  Bobcats: "Hornets",
};

/** The franchise id for a team name ("SuperSonics/Thunder" and old names included). */
export function franchiseOf(team: string | null | undefined): string | null {
  if (!team) return null;
  const first = team.split("/")[0].trim();
  const name = HISTORICAL[first] ?? first;
  return FRANCHISES.find((f) => f.team === name)?.id ?? null;
}

// Mix toward white until the color has 4.5:1 contrast on the page background.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function readable(hex: string, bg = "#0A0A0A"): string {
  const bgL = luminance(bg);
  let mix = 0;
  let out = hex;
  while (mix <= 1) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const m = (c: number) => Math.round(c + (255 - c) * mix);
    out = `#${[m(r), m(g), m(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    if ((luminance(out) + 0.05) / (bgL + 0.05) >= 4.5) return out.toUpperCase();
    mix += 0.05;
  }
  return out.toUpperCase();
}

function teamGradient(id: string): string {
  const { body, trim, inner } = cosmeticTeamLook(id);
  const stops = [body, trim, inner].map((c) => readable(c));
  return `linear-gradient(90deg,${stops[0]} 0%,${stops[0]} 30%,${stops[1]} 60%,${stops[2]} 100%)`;
}

export const NAME_COLORS: Record<string, NameColor> = {
  // --- the practice kits' defaults: free, everyone's ---
  ...Object.fromEntries(KITS.map((k) => [kitKey(k.id), { label: k.label, css: k.text }])),
  // --- every team's colors, A to Z (the 30 franchises and the retro teams) ---
  ...Object.fromEntries(COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, css: teamGradient(t.id), gradient: true }])),
  COMEBACK: {
    label: "Comeback Orange",
    css: "linear-gradient(90deg,#F97316,#FDBA74,#EA580C)",
    gradient: true,
  },
  DEVOTION: { label: "Devotion Pink", css: "#F472B6" },
  FROST: { label: "Frost", css: "linear-gradient(90deg,#40E0D0,#E0FFFC,#14B8A6)", gradient: true },
  TOXIC: { label: "Toxic Green", css: "#4ADE80" },
  MINT: { label: "Mint Fresh", css: "linear-gradient(90deg,#4ADE80,#DCFCE7,#16A34A)", gradient: true },
  SKY: { label: "Sky Blue", css: "#38BDF8" },
  LEMON: { label: "Lemonade", css: "#FDE047" },
  HOTRED: { label: "Hot Hand", css: "#EF4444" },
  TANGERINE: { label: "Tangerine", css: "#FB923C" },
  SPLASH: { label: "Splash Turquoise", css: "#40E0D0" },
  VIOLET: { label: "Purple Reign", css: "#A78BFA" },
  ROYAL: { label: "Royal Purple", css: "linear-gradient(90deg,#A855F7,#E9D5FF,#7C3AED)", gradient: true },
  MIDNIGHT: { label: "Riptide", css: "linear-gradient(90deg,#3B82F6,#BFDBFE,#2563EB)", gradient: true },
  SUNSET: { label: "Sunset", css: "linear-gradient(90deg,#F97316,#EC4899,#8B5CF6)", gradient: true },
  BLAZE: { label: "Blaze", css: "linear-gradient(90deg,#B91C1C,#F87171,#DC2626)", gradient: true },
  ROSE: { label: "Rose Gold", css: "linear-gradient(90deg,#FDA4AF,#FFF1F2,#E8B4B8)", gradient: true },
  GOLD: {
    label: "Championship gold",
    css: "linear-gradient(90deg,#F5D06F,#FFF1B8,#E0A526)",
    gradient: true,
  },
  SUNBURST: { label: "Sunburst", css: "linear-gradient(90deg,#FDE047,#FEFCE8,#EAB308)", gradient: true },
  PRISM: {
    label: "Prism",
    css: "linear-gradient(90deg,#F87171,#FBBF24,#34D399,#60A5FA,#C084FC)",
    gradient: true,
  },
  AURORA: {
    label: "Aurora",
    css: "linear-gradient(90deg,#34D399,#60A5FA,#A78BFA)",
    gradient: true,
  },
  // Each matches the ring of the same name and is unlocked with it, but is bought on its own.
  dynasty: { label: "Dynasty", css: "linear-gradient(90deg,#FACC15,#C084FC,#FDE68A,#A855F7,#FACC15)", gradient: true },
  eclipse: {
    label: "Eclipse",
    css: "linear-gradient(90deg,#FB923C,#FDE68A,#F97316,#FBBF24,#FB923C)",
    gradient: true,
    glow: "#F97316",
  },
  glacier: {
    label: "Glacier",
    css: "linear-gradient(90deg,#BAE6FD,#FFFFFF,#38BDF8,#E0F2FE,#BAE6FD)",
    gradient: true,
    glow: "#38BDF8",
  },
  voltage: {
    label: "Voltage",
    css: "linear-gradient(90deg,#A3E635,#22D3EE,#F0ABFC,#A3E635)",
    gradient: true,
    glow: "#22D3EE",
  },
};

/** Tier IV of a name: white specks drifting through the letters (a 13 by 9 px tile; see globals.css). */
const NAME_GLINTS = "radial-gradient(circle at 30% 40%,#FFFFFF 0 1.3px,transparent 2.1px)";
/**
 * Tier V of a name: a white light gliding across the letters, drawn three times as wide as the name so
 * it starts and ends the loop off the name.
 */
const NAME_SHINE = "linear-gradient(100deg,transparent 0 42%,rgba(255,255,255,0.9) 50%,transparent 58% 100%)";

/**
 * Inline style for a GM's name in their chosen color (empty if none), at its tier. II moves: a solid color pulses
 * between itself and white (from IV only part way, so what's laid over it shows), a gradient's colors flow. III adds a bright glow; IV a light band running across and a
 * brighter glow that swells; V glints drifting through the letters too. Every layer is clipped to the letters.
 */
export function nameStyle(colorId: string | undefined, tier?: Tier): CSSProperties {
  const plain = colorId ? NAME_COLORS[colorId] : undefined;
  const css = plain?.css;
  if (!css) return {};
  const clip = { WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } as const;
  const effects = tierEffects(NAME_EFFECTS, [], tier ?? 1);
  if (!effects.has("flow")) return plain?.gradient ? { backgroundImage: css, ...clip } : { color: css };
  const glowColor = plain?.glow ?? firstHex(css);
  // A solid's color is the background's own color, pulsing to white; a gradient drawn twice as wide drifts across
  // (it starts and ends on one color, so it loops).
  const base = plain?.gradient
    ? { layer: flowGradient(css), size: "200% 100%", move: "cosmetic-flow 4s linear infinite" }
    : { layer: null, size: null, move: "cosmetic-name-pulse 2.4s ease-in-out infinite" };
  const solid = base.layer === null;
  // II and III pulse all the way to white; from IV only part way, so the white band and glints still show on it.
  const pulseTo = effects.has("glints") ? mix(css, "#FFFFFF", 0.35) : "#FFFFFF";
  const color = solid ? { backgroundColor: css, ["--name-pulse" as string]: pulseTo } : {};
  if (!effects.has("glints"))
    return {
      ...(solid ? {} : { backgroundImage: base.layer!, backgroundSize: base.size! }),
      ...color,
      animation: base.move,
      ...(effects.has("glow") ? { filter: `drop-shadow(0 0 8px ${glowColor}dd)` } : {}),
      ...clip,
    };
  // IV and V: a light band runs across over the moving color, and the glow swells.
  const layers = [NAME_SHINE, ...(effects.has("shine") ? [NAME_GLINTS] : []), ...(solid ? [] : [base.layer!])];
  const sizes = ["300% 100%", ...(effects.has("shine") ? ["13px 9px"] : []), ...(solid ? [] : [base.size!])];
  const band = `cosmetic-name-band-${effects.has("shine") ? "glints" : "plain"}${solid ? "" : "-flow"}`;
  return {
    backgroundImage: layers.join(","),
    backgroundSize: sizes.join(","),
    ...color,
    animation: [
      `${band} 4s linear infinite`,
      ...(solid ? [base.move] : []),
      "cosmetic-name-glow 2.4s ease-in-out infinite",
    ].join(", "),
    ["--name-glow" as string]: `${glowColor}ee`,
    ...clip,
  };
}

/** The first hex color in a CSS color or gradient. */
export function firstHex(css: string): string {
  return /#[0-9A-Fa-f]{6}/.exec(css)?.[0] ?? "#FFFFFF";
}

/** Whether a gradient ends on the color it starts with, so copies of it side by side meet without a seam. */
export function loopsAround(css: string): boolean {
  const hexes = css.match(/#[0-9A-Fa-f]{6}/g);
  return !!hexes && hexes.length > 1 && hexes[0].toUpperCase() === hexes[hexes.length - 1].toUpperCase();
}

/** A color or gradient as a gradient that loops (ends on the color it starts with), for flowing. */
/**
 * A banner's art as a background image: a solid banner ("#1E3A8A") is drawn as a flat gradient of its color, and
 * once it moves (tier II up) as its color with a lighter band running through, so the motion shows.
 */
export function bannerImage(css: string, moving = false): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(css)) return css;
  return moving ? flowGradient(css) : `linear-gradient(${css},${css})`;
}

export function flowGradient(css: string): string {
  const hexes = css.match(/#[0-9A-Fa-f]{6}/g) ?? ["#FFFFFF"];
  const loops = hexes.length > 1 && hexes[0].toUpperCase() === hexes[hexes.length - 1].toUpperCase();
  const stops = hexes.length === 1 ? [hexes[0], lighten(hexes[0]), hexes[0]] : loops ? hexes : [...hexes, hexes[0]];
  return `linear-gradient(90deg,${stops.join(",")})`;
}

function lighten(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const m = (c: number) => Math.round(c + (255 - c) * 0.6);
  return `#${[m(r), m(g), m(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

// ---------------------------------------------------------------------------
// Avatar rings
// ---------------------------------------------------------------------------

export interface Ring {
  label: string;
  /** CSS background for the ring (drawn as a padded circle behind the avatar). */
  css: string;
  /** The glow from tier III up, when it isn't the first color. */
  glow?: string;
  /** How it moves from tier II (RingMotion): a spin unless it says otherwise. */
  motion?: RingMotion;
}

/** A franchise's ring: its three team colors around the circle. */
function teamRing(id: string): string {
  const { body, trim, inner } = cosmeticTeamLook(id);
  const third = inner;
  return `conic-gradient(${body},${body} 30%,${trim} 30%,${trim} 55%,${third} 55%,${third} 70%,${body} 70%)`;
}

/** The color families the locker's Colors tab is grouped by, in order: a row each, its solid first. */
export const COLOR_FAMILIES = [
  "red",
  "orange",
  "yellow",
  "green",
  "turquoise",
  "blue",
  "purple",
  "pink",
  "silver",
] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

/** How a Colors ring wears its color: the columns of the Colors tab, the same for every family. */
export const RING_FINISHES = ["solid", "pastel", "deep", "metallic", "split", "swirl", "faceted", "double"] as const;
export type RingFinish = (typeof RING_FINISHES)[number];

/** Each family's light, main and dark shade. */
const FAMILY_SHADES: Record<ColorFamily, [light: string, main: string, dark: string]> = {
  red: ["#FCA5A5", "#DC2626", "#7F1D1D"],
  orange: ["#FDBA74", "#EA580C", "#7C2D12"],
  yellow: ["#FDE68A", "#EAB308", "#713F12"],
  green: ["#86EFAC", "#16A34A", "#14532D"],
  turquoise: ["#99F6E4", "#14B8A6", "#134E4A"],
  blue: ["#93C5FD", "#2563EB", "#1E3A8A"],
  purple: ["#C4B5FD", "#7C3AED", "#4C1D95"],
  pink: ["#F9A8D4", "#DB2777", "#831843"],
  silver: ["#F4F4F5", "#A1A1AA", "#52525B"],
};

/** The color part way from one hex to another ("#FCA5A5" toward white by 0.3). */
function mix(from: string, to: string, t: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [rgb(from), rgb(to)];
  return `#${a
    .map((x, i) =>
      Math.round(x + (b[i] - x) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

const FINISH_CSS: Record<RingFinish, (l: string, m: string, d: string) => string> = {
  solid: (_l, m) => m,
  // A pastel is its light shade, paler at one end and leaning toward the main color at the other: soft but still its color.
  pastel: (l, m) => `linear-gradient(135deg,${mix(l, "#FFFFFF", 0.3)},${l} 50%,${mix(l, m, 0.45)})`,
  deep: (_l, m, d) => `linear-gradient(135deg,${d},${m},#0A0A0A)`,
  metallic: (l, m, d) => `linear-gradient(135deg,${d},${l} 30%,${m} 50%,${l} 70%,${d})`,
  split: (_l, m, d) => `conic-gradient(${m} 0 50%,${d} 50% 100%)`,
  swirl: (l, m, d) => `conic-gradient(${d},${m},${l},${m},${d})`,
  faceted: (l, m, d) => `repeating-conic-gradient(${l} 0 15deg,${m} 15deg 30deg,${d} 30deg 45deg)`,
  double: (l, m) => `radial-gradient(closest-side,${m} 0 86%,#0A0A0A 86% 91%,${l} 91% 100%)`,
};

/**
 * How a ring moves from tier II on, its own for each finish, and kept (faster) under the glow, glints and comet of
 * III to V: spin (the halves of a split turn), light (a light travels round a solid), pearl (a pastel's soft sheen
 * swells and fades), ember (a deep ring smoulders), sheen (a polish sweeps across metal), whirl (a swirl winds back
 * and forth), glimmer (a cut gem turns slowly as light slides the other way across its facets), twin (lights run both ways round a double).
 */
export type RingMotion = "spin" | "light" | "pearl" | "ember" | "sheen" | "whirl" | "glimmer" | "twin";
export const FINISH_MOTION: Record<RingFinish, RingMotion> = {
  solid: "light",
  pastel: "pearl",
  deep: "ember",
  metallic: "sheen",
  split: "spin",
  swirl: "whirl",
  faceted: "glimmer",
  double: "twin",
};

/** Rings bought before the finishes keep their ids: the slot each now fills ("red-metallic" is "cherry"). */
const KEPT_RING_IDS: Record<string, string> = {
  "red-metallic": "cherry",
  "red-deep": "ruby",
  "orange-metallic": "bronze",
  "orange-swirl": "amber",
  "green-pastel": "mint",
  "green-deep": "jade",
  "green-swirl": "toxic",
  "blue-pastel": "ice",
  "blue-deep": "ocean",
  "blue-metallic": "sapphire",
  "purple-pastel": "lavender",
  "purple-metallic": "amethyst",
  "pink-metallic": "rose_gold",
  "pink-swirl": "coral",
  "silver-deep": "slate",
  "silver-metallic": "silver",
};

const capital = (w: string) => w[0].toUpperCase() + w.slice(1);
/** The Colors tab's rings by family, then finish: [id, family, finish]. */
const COLOR_RING_SLOTS: [string, ColorFamily, RingFinish][] = COLOR_FAMILIES.flatMap((family) =>
  RING_FINISHES.map((finish): [string, ColorFamily, RingFinish] => {
    const slot = `${family}-${finish}`;
    return [KEPT_RING_IDS[slot] ?? slot, family, finish];
  }),
);
const COLOR_RINGS: Record<string, Ring> = Object.fromEntries(
  COLOR_RING_SLOTS.map(([id, family, finish]) => [
    id,
    {
      label: finish === "solid" ? capital(family) : `${capital(family)} ${capital(finish)}`,
      css: FINISH_CSS[finish](...FAMILY_SHADES[family]),
      motion: FINISH_MOTION[finish],
    },
  ]),
);

/** Each Colors name color's and ring's family (teams and Premium have none), in the order the tab shows them. */
export const FAMILY_OF: Record<"color" | "ring", Record<string, ColorFamily>> = {
  color: {
    HOTRED: "red",
    BLAZE: "red",
    TANGERINE: "orange",
    COMEBACK: "orange",
    LEMON: "yellow",
    SUNBURST: "yellow",
    TOXIC: "green",
    MINT: "green",
    SPLASH: "turquoise",
    FROST: "turquoise",
    SKY: "blue",
    MIDNIGHT: "blue",
    VIOLET: "purple",
    ROYAL: "purple",
    DEVOTION: "pink",
    ROSE: "pink",
  },
  ring: Object.fromEntries(COLOR_RING_SLOTS.map(([id, family]) => [id, family])),
};

export const RINGS: Record<string, Ring> = {
  // --- the practice kits' defaults: a plain matte ring, free, everyone's ---
  ...Object.fromEntries(KITS.map((k) => [kitKey(k.id), { label: k.label, css: k.base }])),
  // --- the franchises' rings, earned with their name colors ---
  ...Object.fromEntries(COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, css: teamRing(t.id) }])),
  // --- the Colors tab: every color family in every finish ---
  ...COLOR_RINGS,
  citrus: { label: "Citrus", css: "conic-gradient(#FACC15,#84CC16,#FDE047,#22C55E,#FACC15)" },
  dusk: { label: "Dusk", css: "conic-gradient(#F59E0B,#DB2777,#7C3AED,#DB2777,#F59E0B)" },
  flame: { label: "Flame", css: "conic-gradient(#F97316,#FACC15,#EF4444,#F97316,#FDBA74,#F97316)" },
  lightning: { label: "Lightning", css: "linear-gradient(135deg,#FDE047,#FFFFFF,#60A5FA)" },
  ember: { label: "Ember", css: "conic-gradient(#7C2D12,#F97316,#FDE68A,#F97316,#7C2D12)" },
  crown: { label: "Crown", css: "conic-gradient(#FACC15,#A855F7,#FACC15,#A855F7,#FACC15)" },
  neon: { label: "Neon", css: "conic-gradient(#22D3EE,#A3E635,#F472B6,#22D3EE,#818CF8,#22D3EE)" },
  sunset: { label: "Sunset", css: "linear-gradient(135deg,#F97316,#EC4899,#8B5CF6)" },
  inferno: { label: "Inferno", css: "conic-gradient(#DC2626,#F97316,#FACC15,#F97316,#DC2626)" },
  magma: { label: "Magma", css: "linear-gradient(135deg,#7F1D1D,#EF4444,#FCD34D)" },
  spirit: { label: "Team Spirit", css: "conic-gradient(#552583,#FDB927,#007A33,#CE1141,#1D428A,#552583)" },
  royal: { label: "Royal", css: "linear-gradient(135deg,#1E3A8A,#FDE68A,#1E40AF)" },
  nova: { label: "Nova", css: "conic-gradient(#F0F9FF,#38BDF8,#6366F1,#F0F9FF)" },
  diamond: { label: "Diamond", css: "conic-gradient(#A5F3FC,#E0E7FF,#F0ABFC,#A5F3FC,#BAE6FD,#A5F3FC)" },
  solar: { label: "Solar", css: "conic-gradient(#FACC15,#F97316,#EF4444,#FACC15,#FDE047,#FACC15)" },
  aurora: { label: "Aurora", css: "conic-gradient(#34D399,#60A5FA,#A78BFA,#34D399,#2DD4BF,#34D399)" },
  prism: { label: "Prism", css: "conic-gradient(#EF4444,#FBBF24,#34D399,#60A5FA,#C084FC,#EF4444)" },
  galaxy: { label: "Galaxy", css: "conic-gradient(#312E81,#7C3AED,#EC4899,#F59E0B,#312E81)" },
  opal: { label: "Opal", css: "conic-gradient(#FDE68A,#C4B5FD,#99F6E4,#FBCFE8,#FDE68A)" },
  celestial: { label: "Celestial", css: "conic-gradient(#1E3A5F,#FDE68A,#1E3A5F,#E0E7FF,#1E3A5F)" },
  nebula: { label: "Nebula", css: "conic-gradient(#4C1D95,#F472B6,#22D3EE,#4C1D95)" },
  rainbow: { label: "Rainbow", css: "conic-gradient(#EF4444,#F59E0B,#22C55E,#3B82F6,#A855F7,#EF4444)" },
  hologram: { label: "Hologram", css: "conic-gradient(#F0ABFC,#67E8F9,#FDE047,#A3E635,#F0ABFC)" },
  supernova: { label: "Supernova", css: "conic-gradient(#FEFCE8,#FDE047,#F97316,#EF4444,#FEFCE8)" },
  phantom: { label: "Phantom", css: "conic-gradient(#111827,#6366F1,#EC4899,#111827,#818CF8,#111827)" },
  eternal: { label: "Eternal", css: "conic-gradient(#FDE68A,#FFFFFF,#A5F3FC,#FFFFFF,#FDE68A)" },
  // Each matches the name color of the same name and is unlocked with it, but is bought on its own.
  dynasty: { label: "Dynasty", css: "conic-gradient(#FACC15,#7C3AED,#FDE68A,#7C3AED,#FACC15)" },
  eclipse: {
    label: "Eclipse",
    css: "conic-gradient(#0F172A,#F97316,#FDE68A,#0F172A,#EA580C,#0F172A)",
    glow: "#F97316",
  },
  glacier: { label: "Glacier", css: "conic-gradient(#E0F2FE,#38BDF8,#FFFFFF,#0EA5E9,#E0F2FE)", glow: "#38BDF8" },
  voltage: {
    label: "Voltage",
    css: "conic-gradient(#A3E635,#22D3EE,#F0ABFC,#A3E635,#22D3EE,#A3E635)",
    glow: "#22D3EE",
  },
  legacy: { label: "Legacy", css: "conic-gradient(#D4A017,#1F2937,#D4A017,#FFFFFF,#D4A017)" },
  apex: { label: "Apex", css: "conic-gradient(#0F172A,#F43F5E,#FBBF24,#0F172A)" },
  // --- solid rings: one flat color ---
  // --- more gradients within one color family ---
};
/** How a ring moves from tier II (RingMotion): its finish's motion, or a spin (teams, Premium, the kits). */
export const ringMotion = (id: string): RingMotion => RINGS[id]?.motion ?? "spin";
