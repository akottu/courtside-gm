import { bannerImage, parseStyle } from "@/domain/progression/cosmetics";
import { bannerOf } from "@/domain/progression/cosmeticMixes";

/** Full under the rank, avatar and name; faint under the numbers on the right, gone at the edge. */
const MASK = "linear-gradient(90deg, #000 0%, #000 30%, rgba(0,0,0,0.35) 70%, transparent 100%)";

/**
 * A GM's header behind their row in standings and leaderboards, kept quiet: never moving, softened, and
 * faded under the numbers so they read. The whole banner is drawn across the row (many Premium banners are
 * dark at both ends, so a row showing only their left edge showed nothing). Put it first in a row that is
 * `relative overflow-hidden`; `style` is the profile's avatar_url.
 */
export default function RowHeader({ style }: { style: string | null | undefined }) {
  const header = parseStyle(style).header;
  const h = bannerOf(header ?? undefined);
  if (!h) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-45"
      style={{ backgroundImage: bannerImage(h.css), maskImage: MASK, WebkitMaskImage: MASK }}
    />
  );
}
