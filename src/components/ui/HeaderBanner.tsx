import type { ReactNode } from "react";
import { bannerArt, bannerOf, PANEL_GAPS } from "@/domain/progression/bannerStyles";
import { splitTier } from "@/domain/progression/cosmeticTiers";

/** A faded header: full at the top-left, gone by the bottom-right corner. */
const FADE = "linear-gradient(to bottom right, #000 0%, rgba(0,0,0,0.55) 45%, transparent 100%)";

/**
 * A GM's banner (src/domain/progression/bannerStyles) behind what's inside it: their profile's name row, or a
 * swatch in the locker. Each tier is its own look, and only tier V moves. With no banner it lays the children out as
 * they are.
 */
export default function HeaderBanner({
  header,
  faded = false,
  className = "",
  children,
}: {
  /** The banner id (BANNERS) with its tier ("LAL", "LAL@2": withTier), or nothing for no banner. */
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

/** A light sweeping across a solid banner at tier V, the way its panels slide the other way. */
const SWEEP = "linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent)";

/**
 * The banner itself, filling its (relative) parent: its design at its tier, and at V its motion. Shared by the
 * profile's banner (HeaderBanner) and the one behind each standings row (RowHeader). `mask` fades it (a CSS mask
 * image); nothing is drawn for no banner.
 *
 * Tier V moves for everyone, whatever the Effects setting short of Off (globals.css, .banner-v), and only by
 * transforms, which the graphics card does on its own: dozens of them on a page cost a phone next to nothing. A row
 * off the screen holds still (RowHeader).
 */
export function BannerArt({
  header,
  className = "",
  mask,
}: {
  header?: string | null;
  className?: string;
  mask?: string;
}) {
  const worn = splitTier(header);
  const art = bannerArt(worn.id, worn.tier);
  if (!worn.id || !art) return null;
  return (
    <div
      className={`fx-hold pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      aria-hidden
    >
      {art.motion === "flow" ? (
        // A Premium banner at V: its colors flow along, drawn twice as wide and slid (it ends on its first color).
        <div
          className="banner-v banner-v-flow absolute inset-y-0 left-0 w-[200%]"
          style={{ backgroundImage: art.background, backgroundSize: "50% 100%", backgroundRepeat: "repeat-x" }}
        />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: art.background }} />
      )}
      {/* A solid at V: its four panels slide left as a shine sweeps right. */}
      {art.motion === "panels" && (
        <>
          <div
            className="banner-v banner-slide-left absolute inset-y-0 left-0 w-[200%]"
            style={{ backgroundImage: PANEL_GAPS, backgroundSize: "50% 100%" }}
          />
          <div className="banner-v banner-v-sweep absolute inset-y-0 left-0 w-1/3" style={{ backgroundImage: SWEEP }} />
        </>
      )}
      {/* A team at V: its two jersey stripes move across the split (held still: at the seam, as at tier III). Each
          stripe is a bar slanted like the split (skewed, not a gradient in the moving box), so it runs the banner's
          whole height whatever the banner's shape. */}
      {art.motion === "stripes" && art.stripe && (
        <div className="banner-v banner-v-sweep banner-v-stripes absolute inset-y-0 left-0 w-1/3">
          {["38%", "51%"].map((left) => (
            <div
              key={left}
              className="absolute inset-y-0 w-[8%] -skew-x-[25deg]"
              style={{ left, backgroundColor: art.stripe }}
            />
          ))}
        </div>
      )}
      {art.dots && <Dots colors={art.dots} />}
      {/* Dark on the left, where the name sits, so it reads on a banner in its own colors. */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/20 to-transparent" />
      {art.frame && (
        <div className="absolute inset-0 rounded-[inherit]" style={{ boxShadow: `inset 0 0 0 3px ${art.frame}` }} />
      )}
    </div>
  );
}

/**
 * A Premium banner's dots along its top, in its colors in turn: a strip a third of the banner tall (at most 22px),
 * so on a standings row they're small and above the name. Sized off the strip's own height (container units).
 */
function Dots({ colors }: { colors: readonly string[] }) {
  const n = colors.length;
  return (
    <div className="absolute inset-x-0 top-[6%] h-[30%] max-h-[22px]" style={{ containerType: "size" }}>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: colors
            .map(
              (c, i) =>
                `radial-gradient(circle closest-side at ${(((i + 0.5) / n) * 100).toFixed(2)}% 50%,${c} 0 62%,transparent 67%)`,
            )
            .join(","),
          backgroundSize: `${n * 100}cqh 100cqh`,
          backgroundRepeat: "repeat-x",
        }}
      />
    </div>
  );
}
