import { bannerImage, parseStyle } from "@/domain/progression/cosmetics";
import { HEADERS } from "@/domain/progression/premiumCosmetics";

/**
 * A GM's header behind their row in standings and leaderboards, kept quiet:
 * faint, never moving, and faded out completely by the middle of the row so
 * it's gone before the numbers. Put it first in a row that is `relative
 * overflow-hidden`; `style` is the profile's avatar_url.
 */
export default function RowHeader({ style }: { style: string | null | undefined }) {
  const header = parseStyle(style).header;
  const h = header ? HEADERS[header] : undefined;
  if (!h) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-30"
      style={{
        backgroundImage: bannerImage(h.css),
        maskImage: "linear-gradient(90deg, #000 0%, transparent 100%)",
        WebkitMaskImage: "linear-gradient(90deg, #000 0%, transparent 100%)",
      }}
    />
  );
}
