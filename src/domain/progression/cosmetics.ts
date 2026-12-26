import { jerseyAvatarPlayer, NO_AVATAR } from "@/domain/players/jerseyAvatar";
import { KITS as TEAM_KIT_NAMES, type Kit } from "@/domain/players/jerseyEras";
import { SLOT_TOP_TIER, withTier, type Slot, type UpperTier } from "./cosmeticTiers";
import { isKitKey, kitById, kitKey, KITS, pinnyAvatar, pinnyKit, type KitId } from "./practiceKits";
import { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily } from "./colorFamilies";
import { bannerOf, courtOf } from "./cosmeticMixes";

export { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily };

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
    // A court or banner from the tables, or one built (cosmeticMixes).
    const court = str(raw.k) && courtOf(raw.k as string) ? (raw.k as string) : undefined;
    const header = str(raw.h) && bannerOf(raw.h as string) ? (raw.h as string) : undefined;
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
// Name colors live in nameColors.ts: re-exported here, where the rest of the style is.
// ---------------------------------------------------------------------------

export { NAME_COLORS, nameStyle, type NameColor, type NameKind } from "./nameColors";
import { NAME_COLORS } from "./nameColors";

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

/** How a Colors ring wears its color: the columns of the Colors tab, the same for every family. */
export const RING_FINISHES = ["solid", "pastel", "deep", "metallic", "split", "swirl", "faceted", "double"] as const;
export type RingFinish = (typeof RING_FINISHES)[number];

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
export const FAMILY_OF: Record<"ring", Record<string, ColorFamily>> = {
  ring: Object.fromEntries(COLOR_RING_SLOTS.map(([id, family]) => [id, family])),
};

export const RINGS: Record<string, Ring> = {
  // --- the practice kits' defaults: a plain matte ring, free, everyone's ---
  ...Object.fromEntries(KITS.map((k) => [kitKey(k.id), { label: k.label, css: k.base }])),
  // --- the franchises' rings, earned with their name colors ---
  ...Object.fromEntries(COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, css: teamRing(t.id) }])),
  // --- the Colors tab: every color family in every finish ---
  ...COLOR_RINGS,
  // The Meadow set's ring (bought as "citrus" before the sets).
  citrus: { label: "Meadow", css: "conic-gradient(#FACC15,#84CC16,#FDE047,#22C55E,#FACC15)" },
  dusk: { label: "Dusk", css: "conic-gradient(#F59E0B,#DB2777,#7C3AED,#DB2777,#F59E0B)" },
  lightning: { label: "Lightning", css: "linear-gradient(135deg,#FDE047,#FFFFFF,#60A5FA)" },
  neon: { label: "Neon", css: "conic-gradient(#22D3EE,#A3E635,#F472B6,#22D3EE,#818CF8,#22D3EE)" },
  sunset: { label: "Sunset", css: "linear-gradient(135deg,#F97316,#EC4899,#8B5CF6)" },
  inferno: { label: "Inferno", css: "conic-gradient(#DC2626,#F97316,#FACC15,#F97316,#DC2626)" },
  spirit: { label: "Team Spirit", css: "conic-gradient(#552583,#FDB927,#007A33,#CE1141,#1D428A,#552583)" },
  aurora: { label: "Aurora", css: "conic-gradient(#34D399,#60A5FA,#A78BFA,#34D399,#2DD4BF,#34D399)" },
  prism: { label: "Prism", css: "conic-gradient(#EF4444,#FBBF24,#34D399,#60A5FA,#C084FC,#EF4444)" },
  nebula: { label: "Nebula", css: "conic-gradient(#4C1D95,#F472B6,#22D3EE,#4C1D95)" },
  // Each matches the name color of the same name and is unlocked with it, but is bought on its own.
  lagoon: { label: "Lagoon", css: "conic-gradient(#0E7490,#5EEAD4,#1D4ED8,#06B6D4,#0E7490)", glow: "#06B6D4" },
  championship: {
    label: "Championship Gold",
    css: "conic-gradient(#F5D06F,#FFF1B8,#E0A526,#FFF1B8,#F5D06F)",
    glow: "#F5D06F",
  },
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
  // --- solid rings: one flat color ---
  // --- more gradients within one color family ---
};
/** How a ring moves from tier II (RingMotion): its finish's motion, or a spin (teams, Premium, the kits). */
export const ringMotion = (id: string): RingMotion => RINGS[id]?.motion ?? "spin";
