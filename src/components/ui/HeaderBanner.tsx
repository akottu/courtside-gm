import type { ReactNode } from "react";
import { bannerImage, loopsAround } from "@/domain/progression/cosmetics";
import { bannerKind, bannerOf } from "@/domain/progression/cosmeticMixes";
import { bannerTierShow, splitTier, type BannerEffect } from "@/domain/progression/cosmeticTiers";
import BannerTierFx from "./BannerTierFx";
import TierTrim from "./TierTrim";
import { BANNER_SCENE_ART } from "./bannerScenes/scenes";

/** A faded header: full at the top-left, gone by the bottom-right corner. */
const FADE = "linear-gradient(to bottom right, #000 0%, rgba(0,0,0,0.55) 45%, transparent 100%)";

/**
 * A GM's header (src/domain/progression/premiumCosmetics) behind what's
 * inside it: their profile's name row, or a swatch in the locker. Moving
 * headers drift; the Spotlight has a light sweep across. Higher tiers add
 * motion over the banner's own design (src/domain/progression/cosmeticTiers). With no header it
 * lays the children out as they are.
 */
export default function HeaderBanner({
  header,
  faded = false,
  className = "",
  children,
}: {
  /** The header id (HEADERS) with its tier ("LAL", "LAL@2": withTier), or nothing for no banner. */
  header?: string | null;
  /** Behind a profile's name: a little softer, fading out completely toward the bottom-right corner, so the
   *  text over it reads on any header. Swatches in the locker show it at full strength. */
  faded?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  if (!bannerOf(splitTier(header).id)) return <div className={className}>{children}</div>;
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <BannerArt header={header} className={faded ? "opacity-80" : ""} mask={faded ? FADE : undefined} />
      <div className={`relative ${className}`}>{children}</div>
    </div>
  );
}

/**
 * The banner itself, filling its (relative) parent: its design and, by tier, its motion. Shared by the
 * profile's banner (HeaderBanner) and the one behind each standings row (RowHeader). `mask` fades it
 * (a CSS mask image); nothing is drawn for no banner.
 */
export function BannerArt({
  header,
  className = "",
  mask,
  lite = false,
}: {
  header?: string | null;
  className?: string;
  mask?: string;
  /** Only the banner's own design and motion (its flow, sweep, sliding stripes), without its scene or tier
   *  effects: for a row in a long list, where dozens of full banners would keep a phone busy. */
  lite?: boolean;
}) {
  const worn = splitTier(header);
  const h = bannerOf(worn.id);
  if (!worn.id || !h) return null;
  // Tiers II to V: the banner's kind's own ladder (solids, gradients, teams: BANNER_LADDERS). What it does at tier
  // I (a Drift's flow, the Spotlight's sweep) it keeps.
  // A Premium banner has its own scene instead, a layer more each tier from II.
  const Scene = BANNER_SCENE_ART[worn.id];
  const ladder = Scene ? new Set<BannerEffect>() : bannerTierShow(bannerKind(worn.id), worn.tier);
  // Lite keeps only the stripes sliding (the banner's own design moving), not the effects over it.
  const effects = lite ? new Set<BannerEffect>(ladder.has("slide") ? ["slide"] : []) : ladder;
  const image = bannerImage(h.css);
  const slides = effects.has("slide") && loopsAround(image);
  const hexes = Array.from(new Set(h.css.match(/#[0-9A-Fa-f]{6}/g) ?? ["#FFFFFF"]));
  return (
    <div
      className={`fx-hold pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      aria-hidden
    >
      {/* Its own design throughout: a Drift flows; a team's stripes slide left for good from tier II. */}
      {slides ? (
        <div
          className="banner-slide-left absolute inset-y-0 left-0 w-[200%]"
          style={{ backgroundImage: image, backgroundSize: "50% 100%", backgroundRepeat: "repeat-x" }}
        />
      ) : (
        <div className={`absolute inset-0 ${h.flow ? "cosmetic-flow" : ""}`} style={{ backgroundImage: image }} />
      )}
      {h.sweep && (
        <div className="absolute inset-0 overflow-hidden">
          <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        </div>
      )}
      {Scene && !lite && worn.tier > 1 && <Scene layers={worn.tier - 1} />}
      {/* Dark on the left, where the name sits. */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/10 to-transparent" />
      {effects.size > 0 && !lite && (
        <BannerTierFx effects={effects} accent={bannerAccent(hexes)} colors={[...hexes, "#FFFFFF"]} />
      )}
      {/* From tier II, a metal edge round it: its tier at a glance. */}
      <TierTrim tier={worn.tier} width={2} />
    </div>
  );
}

/** A light color of the banner's own for its lights: its brightest color, halfway to white. */
function bannerAccent(hexes: string[]): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (h: string) => rgb(h).reduce((s, v, i) => s + v * [0.299, 0.587, 0.114][i], 0);
  const bright = hexes.reduce((a, b) => (lum(b) > lum(a) ? b : a));
  return `#${rgb(bright)
    .map((v) =>
      Math.round(v + (255 - v) * 0.5)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
