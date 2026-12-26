import { COSMETIC_TEAMS } from "./franchises";
import { kitHeaderCss, kitKey, KITS } from "./practiceKits";
import { mix, outlineTint, PREMIUM_NAMES, SOLID_NAMES, TEAM_NAME_COLORS } from "./nameColors";
import type { Tier, UpperTier } from "./cosmeticTiers";

/**
 * Banners: the band across the top of a GM's profile and behind their row in standings, and how each tier draws
 * it. They match the name colors and rings (nameColors.ts, ringStyles.ts): the same twelve solids, the same team
 * colors and the same sixteen Premium gradients, with the same ids as the rings.
 *
 * Four kinds:
 * - kit: the practice kits' tinted bands, free, with no tiers;
 * - solid: one color (and its dark shade);
 * - team: a franchise's three colors;
 * - premium: a gradient of three or more clearly different colors.
 *
 * The tiers build up, one look at a time (never stacked effects), and only tier V moves:
 * - solid: plain, a pale outline round the edge, a net of its dark shade, four panels with a shine, the panels
 *   sliding left as the shine sweeps right;
 * - team: diagonal stripes of its first two colors, a split, the split with two jersey stripes of the third color
 *   at the seam, those with a frame of the third color, the frame with the two stripes moving across the split;
 * - premium: dots in its colors along the top, color blocks, the gradient sliced into strips, a gradient, the colors
 *   flowing along.
 *
 * What a banner looks like (bannerArt) is plain data; components/ui/HeaderBanner draws it.
 */

export type BannerKind = "kit" | "solid" | "team" | "premium";

export interface Banner {
  label: string;
  kind: BannerKind;
  /** kit: [base]; solid: [color, dark shade]; team: its three colors; premium: the gradient's colors. */
  colors: readonly string[];
  /** Tier I as one CSS background, for a small preview (a toast's swatch). */
  css: string;
}

/** The Premium banners' ids: their names' in lower case, like the Premium rings. */
export const PREMIUM_BANNER_IDS: readonly string[] = PREMIUM_NAMES.map(([id]) => id.toLowerCase());
/** The solid banners' ids, in the order the locker shows them: the solid names'. */
export const SOLID_BANNER_IDS: readonly string[] = SOLID_NAMES.map(([id]) => id);

const gradient = (colors: readonly string[], angle: number) => `linear-gradient(${angle}deg,${colors.join(",")})`;
/** Colors as equal blocks with hard edges, side by side. */
const blocks = (colors: readonly string[]) => {
  const w = 100 / colors.length;
  return `linear-gradient(90deg,${colors.map((c, i) => `${c} ${+(i * w).toFixed(2)}% ${+((i + 1) * w).toFixed(2)}%`).join(",")})`;
};
/** A team's tier I: diagonal stripes of its first two colors. */
const stripes = (a: string, b: string) => `repeating-linear-gradient(115deg,${a} 0 36px,${b} 36px 72px)`;
const split = (a: string, b: string) => `linear-gradient(115deg,${a} 0 55%,${b} 55%)`;
/** The split with two jersey stripes of the third color at the seam. */
const jerseyStripes = (a: string, b: string, c: string) =>
  `linear-gradient(115deg,${a} 0 52%,${c} 52% 54.5%,${a} 54.5% 56%,${c} 56% 58.5%,${b} 58.5%)`;
/** A Premium banner's tier I ground under its dots: its first color, darkened most of the way. */
const dotGround = (c: string) => mix(c, "#0A0A0A", 0.8);

export const BANNERS: Record<string, Banner> = {
  ...Object.fromEntries(
    KITS.map((k) => [
      kitKey(k.id),
      { label: k.label, kind: "kit", colors: [k.base], css: kitHeaderCss(k) } satisfies Banner,
    ]),
  ),
  ...Object.fromEntries(
    SOLID_NAMES.map(([id, label, color, dark]) => [
      id,
      { label, kind: "solid", colors: [color, dark], css: color } satisfies Banner,
    ]),
  ),
  ...Object.fromEntries(
    COSMETIC_TEAMS.map((t) => {
      const [a, b] = TEAM_NAME_COLORS[t.id];
      return [
        t.id,
        { label: t.team, kind: "team", colors: TEAM_NAME_COLORS[t.id], css: stripes(a, b) } satisfies Banner,
      ];
    }),
  ),
  ...Object.fromEntries(
    PREMIUM_NAMES.map(([id, label, colors]) => [
      id.toLowerCase(),
      { label, kind: "premium", colors, css: dotGround(colors[0]) } satisfies Banner,
    ]),
  ),
};

/** A banner by id: only the table's own entries ("toString" isn't one). */
export const bannerOf = (id: string | undefined): Banner | undefined =>
  id && Object.prototype.hasOwnProperty.call(BANNERS, id) ? BANNERS[id] : undefined;

/** What each tier of a banner looks like, by kind, in a few words (the locker's tier chips). */
export const BANNER_TIER_BLURBS: Record<Exclude<BannerKind, "kit">, Record<UpperTier, string>> = {
  solid: { 2: "pale outline", 3: "net", 4: "panels with a shine", 5: "panels and shine moving" },
  team: { 2: "split", 3: "jersey stripes", 4: "stripes and a frame", 5: "the frame, the stripes moving across" },
  premium: { 2: "color blocks", 3: "sliced gradient", 4: "gradient", 5: "the colors flowing" },
};

/**
 * How a banner moves at tier V: its panels sliding left as a shine sweeps right (a solid), its two jersey stripes
 * moving across (a team), its colors flowing along (Premium).
 */
export type BannerMotion = "panels" | "stripes" | "flow";

export interface BannerArt {
  /** The banner's CSS background. */
  background: string;
  /** A frame round the inside of the banner, in this color. */
  frame?: string;
  /** Dots along the top, in these colors in turn (a Premium banner at tier I). */
  dots?: readonly string[];
  /** How it moves (tier V only), and in what color: a solid's panels' gaps' shine or a team's stripes. */
  motion?: BannerMotion;
  /** The moving stripes' color (a team at V). */
  stripe?: string;
}

/** A shine across the top of the banner, fading out half way down. */
const SHINE = "linear-gradient(180deg,rgba(255,255,255,.35) 0 30%,rgba(255,255,255,0) 60%)";
/** The page's dark between panels and strips. */
const GAP = "rgba(10,10,10,.92)";
/** Four panels: a gap three pixels wide at the end of each quarter. */
export const PANEL_GAPS = `repeating-linear-gradient(90deg,transparent 0 calc(25% - 3px),${GAP} calc(25% - 3px) 25%)`;
/** A Premium banner's strips: a four-pixel gap every twenty-six pixels. */
const SLITS = `repeating-linear-gradient(90deg,transparent 0 22px,${GAP} 22px 26px)`;
/** A net of lines a pixel and a half wide, nine apart, both ways. */
const net = (c: string) =>
  [45, -45].map((a) => `repeating-linear-gradient(${a}deg,${c} 0 1.5px,transparent 1.5px 9px)`).join(",");
const flat = (c: string) => `linear-gradient(${c},${c})`;

/**
 * How a banner is drawn at a tier (null for no banner, or one that isn't sold any more). Tier V is the only one
 * that moves; with reduced motion, or with effects not on Full, it holds still (globals.css).
 */
export function bannerArt(id: string | undefined, tier: Tier = 1): BannerArt | null {
  const banner = bannerOf(id);
  if (!banner) return null;
  const c = banner.colors;
  switch (banner.kind) {
    case "kit":
      return { background: banner.css };
    case "solid": {
      const [color, dark] = c;
      if (tier === 1) return { background: flat(color) };
      if (tier === 2) return { background: flat(color), frame: outlineTint(color) };
      if (tier === 3) return { background: `${net(dark)},${flat(color)}` };
      if (tier === 4) return { background: `${SHINE},${PANEL_GAPS},${flat(color)}` };
      // The panels and the shine are drawn moving over the plain color (HeaderBanner).
      return { background: flat(color), motion: "panels" };
    }
    case "team": {
      const [a, b, third] = c;
      if (tier === 1) return { background: stripes(a, b) };
      if (tier === 2) return { background: split(a, b) };
      if (tier === 3) return { background: jerseyStripes(a, b, third) };
      if (tier === 4) return { background: jerseyStripes(a, b, third), frame: third };
      // Tier IV's frame stays; its two stripes move across the split.
      return { background: split(a, b), frame: third, motion: "stripes", stripe: third };
    }
    case "premium": {
      if (tier === 1) return { background: flat(dotGround(c[0])), dots: c };
      if (tier === 2) return { background: blocks(c) };
      if (tier === 3) return { background: `${SLITS},${gradient(c, 90)}` };
      if (tier === 4) return { background: gradient(c, 115) };
      // Ending on its first color and drawn twice as wide, so it flows round without a seam.
      return { background: gradient([...c, c[0]], 90), motion: "flow" };
    }
  }
}
