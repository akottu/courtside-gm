import { useId } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";

/**
 * A Franchise month's own icon, like a daily pool's (ThemeMark): January's snowflake, February's heart, March's
 * shamrock … October's jack-o'-lantern, November's turkey, December's tree. Material Symbols where one fits; the rest
 * are drawn here in the same style, 1em square in the text colour.
 */
const MATERIAL: Partial<Record<number, IconName>> = {
  1: "ac_unit",
  2: "favorite",
  4: "rainy",
  5: "local_florist",
  6: "icecream",
  8: "surfing",
  9: "nest_eco_leaf",
};

/** One heart-shaped leaf, pointing at the middle: three make the shamrock. */
const LEAF =
  "M12 12C9.6 9.7 7.3 8.4 7.3 6.2 7.3 4.6 8.5 3.5 9.8 3.5c1 0 1.8.5 2.2 1.2.4-.7 1.2-1.2 2.2-1.2 1.3 0 2.5 1.1 2.5 2.7 0 2.2-2.3 3.5-4.7 5.8Z";

/** A firework: sparks out from a point. */
function Burst({ cx, cy, r, sparks, width }: { cx: number; cy: number; r: number; sparks: number; width: number }) {
  return (
    <g stroke="currentColor" strokeWidth={width} strokeLinecap="round">
      {Array.from({ length: sparks }, (_, i) => {
        const a = (2 * Math.PI * i) / sparks;
        const c = Math.cos(a);
        const s = Math.sin(a);
        return <path key={i} d={`M${cx + r * 0.35 * c} ${cy + r * 0.35 * s}L${cx + r * c} ${cy + r * s}`} />;
      })}
    </g>
  );
}

/** Drawn on a 24-unit square, in the text colour. */
function Drawn({ month, maskId }: { month: number; maskId: string }) {
  switch (month) {
    case 3: // A shamrock.
      return (
        <>
          {[0, 120, 240].map((a) => (
            <path key={a} transform={`rotate(${a} 12 12)`} d={LEAF} />
          ))}
          <path
            d="M12.6 12.6q2.4 4.4 6.4 8.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );
    case 7: // Fireworks.
      return (
        <>
          <Burst cx={9.5} cy={9.5} r={7.5} sparks={10} width={1.9} />
          <Burst cx={18} cy={16.5} r={4.6} sparks={8} width={1.6} />
          <circle cx="5" cy="19.5" r="1.2" />
          <circle cx="20.5" cy="5" r="1" />
        </>
      );
    case 10: // A jack-o'-lantern: the face is cut out of the pumpkin.
      return (
        <path
          fillRule="evenodd"
          d="M11 6.2V3.6c0-.7.5-1.2 1.2-1.2h1.6V4H13v2.2c-.3 0-.7-.1-1-.1s-.7 0-1 .1ZM12 6.2c-.9 0-1.6.2-2.2.5C8.8 6.2 7.6 6 6.4 6.5 3.6 7.6 2.4 10.4 2.4 13.4s1.5 6.6 5.5 7.1c1.4.2 2.8-.1 4.1-.5 1.3.4 2.7.7 4.1.5 4-.5 5.5-4.1 5.5-7.1s-1.2-5.8-4-6.9c-1.2-.5-2.4-.3-3.4.2-.6-.3-1.3-.5-2.2-.5ZM8.3 10.4l1.9 2.9H6.4Zm7.4 0 1.9 2.9h-3.8ZM6.6 15h10.8l-1.6 2.8-1.6-1.1-2.2 1.3-2.2-1.3-1.6 1.1Z"
        />
      );
    case 11: // A turkey: seven tail feathers fanned behind its body, with a gap between them.
      return (
        <>
          <mask id={maskId}>
            <rect width="24" height="24" fill="#fff" />
            <circle cx="12" cy="14.6" r="6.3" fill="#000" />
          </mask>
          <g mask={`url(#${maskId})`}>
            {[-78, -52, -26, 0, 26, 52, 78].map((a) => (
              <ellipse key={a} cx="12" cy="4.6" rx="2.05" ry="4.1" transform={`rotate(${a} 12 13.2)`} />
            ))}
          </g>
          <ellipse cx="12" cy="15.8" rx="4.6" ry="4.9" />
          {/* The head, with its beak and eye cut out. */}
          <path
            fillRule="evenodd"
            d="M12 8a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 12 8Zm0 3.4 1.6.9-1.6.8ZM11.1 9.45a.55.55 0 1 0 0 1.1.55.55 0 0 0 0-1.1Z"
          />
          <path
            d="M10.4 20.4 9.6 22.6M13.6 20.4l.8 2.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      );
    default: // December: a Christmas tree with a star.
      return (
        <>
          <path d="m12 1.6.9 1.9 2 .2-1.5 1.4.4 2L12 6.1l-1.8 1 .4-2-1.5-1.4 2-.2Z" />
          <path d="M12 6.6 7.2 12h2.4l-4.1 4.8h2.8L4 21h16l-4.3-4.2h2.8L14.4 12h2.4Z" />
          <path d="M10.6 21h2.8v2h-2.8Z" />
        </>
      );
  }
}

export default function MonthMark({ month, className = "" }: { month: string; className?: string }) {
  // useId has colons, which a url(#…) reference can trip on.
  const maskId = `month-${useId().replace(/:/g, "")}`;
  const m = Number(month.split("-")[1]);
  const icon = MATERIAL[m];
  if (icon) return <Icon name={icon} className={className} />;
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      aria-hidden
    >
      <Drawn month={m} maskId={maskId} />
    </svg>
  );
}
