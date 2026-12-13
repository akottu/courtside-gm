import type { ReactNode } from "react";
import { bannerImage, firstHex, loopsAround } from "@/domain/progression/cosmetics";
import { HEADERS } from "@/domain/progression/premiumCosmetics";
import { HEADER_EFFECTS, splitTier, tierEffects } from "@/domain/progression/cosmeticTiers";
import Glints from "./Glints";
import Spotlights from "./Spotlights";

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
  const worn = splitTier(header);
  const h = worn.id ? HEADERS[worn.id] : undefined;
  if (!h) return <div className={className}>{children}</div>;
  // II to IV add what the banner doesn't do yet: its design moving, a light sweep, a glowing edge (glints for one
  // that already moves or sweeps); V spotlights. A banner that flows at tier I counts as moving.
  const base = [...(h.flow ? (["move"] as const) : []), ...(h.sweep ? (["sweep"] as const) : [])];
  const effects = tierEffects(HEADER_EFFECTS, base, worn.tier);
  const image = bannerImage(h.css, effects.has("move"));
  const slides = !h.flow && effects.has("move") && loopsAround(image);
  return (
    <div
      className={`relative overflow-hidden rounded-2xl ${effects.has("glow") ? "cosmetic-pulse" : ""}`}
      style={effects.has("glow") ? { ["--cosmetic-glow" as string]: `${firstHex(h.css)}cc` } : undefined}
    >
      <div
        className={`pointer-events-none absolute inset-0 ${faded ? "opacity-80" : ""}`}
        style={faded ? { maskImage: FADE, WebkitMaskImage: FADE } : undefined}
        aria-hidden
      >
        {/* Its own design throughout. A flowing banner drifts; once any other moves, art that starts and ends
            on one color (a team's stripes) slides across for good, and the rest sways side to side. */}
        {slides ? (
          <div
            className="cosmetic-slide absolute inset-y-0 left-0 w-[200%]"
            style={{ backgroundImage: image, backgroundSize: "50% 100%", backgroundRepeat: "repeat-x" }}
          />
        ) : (
          <div
            className={`absolute inset-0 ${h.flow ? "cosmetic-flow" : effects.has("move") ? "cosmetic-sway" : ""}`}
            style={{ backgroundImage: image }}
          />
        )}
        {effects.has("sweep") && (
          <div className="absolute inset-0 overflow-hidden">
            <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </div>
        )}
        {effects.has("glints") && <Glints size={10} />}
        {effects.has("spotlight") && <Spotlights />}
        {/* Dark on the left, where the name sits. */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/10 to-transparent" />
      </div>
      <div className={`relative ${className}`}>{children}</div>
    </div>
  );
}
