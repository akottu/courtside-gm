import { jerseyAvatarPlayer, NO_AVATAR } from "@/domain/players/jerseyAvatar";
import { KITS as TEAM_KIT_NAMES, type Kit } from "@/domain/players/jerseyEras";
import { SLOT_TOP_TIER, withTier, type Slot, type UpperTier } from "./cosmeticTiers";
import { isKitKey, kitById, kitKey, pinnyAvatar, pinnyKit, type KitId } from "./practiceKits";
import { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily } from "./colorFamilies";
import { courtOf } from "./cosmeticMixes";
import { bannerOf } from "./bannerStyles";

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
 * Name colors and rings are just bought; some Premium courts and banners are earned through an achievement first
 * (src/domain/progression/achievements.ts PREMIUM_UNLOCKS).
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
  /** The banner across their profile (bannerStyles BANNERS). */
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
    const ring = ringOf(str(raw.r)) ? (raw.r as string) : undefined;
    const color = str(raw.c) && NAME_COLORS[raw.c as string] ? (raw.c as string) : undefined;
    // A court from the table or one built (cosmeticMixes); a banner from its table.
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
import { FRANCHISES } from "./franchises";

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

// ---------------------------------------------------------------------------
// Avatar rings live in ringStyles.ts: re-exported here, where the rest of the style is.
// ---------------------------------------------------------------------------

export { RINGS, ringArt, type Ring, type RingKind } from "./ringStyles";
import { ringOf } from "./ringStyles";
