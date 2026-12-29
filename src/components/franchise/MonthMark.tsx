import { useId } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";

/**
 * A Franchise month's own icon, like a daily pool's (ThemeMark): January's snowflake, February's heart, March's
 * shamrock, April's rain, May's flower, June's ice cream, July's barbecue, August's beach, September's falling leaves,
 * October's jack-o'-lantern, November's roast turkey, December's tree. Material Symbols where one fits; the rest
 * are drawn here in the same style, 1em square in the text colour.
 */
const MATERIAL: Partial<Record<number, IconName>> = {
  1: "ac_unit",
  2: "favorite",
  4: "rainy",
  5: "local_florist",
  6: "icecream",
};

/** One heart-shaped leaf, pointing at the middle: three make the shamrock. */
const LEAF =
  "M12 12C9.6 9.7 7.3 8.4 7.3 6.2 7.3 4.6 8.5 3.5 9.8 3.5c1 0 1.8.5 2.2 1.2.4-.7 1.2-1.2 2.2-1.2 1.3 0 2.5 1.1 2.5 2.7 0 2.2-2.3 3.5-4.7 5.8Z";

/** A leaf with its midrib cut out, centred on (x, y): September's falling leaves. */
function Leaf({ x, y, scale, angle }: { x: number; y: number; scale: number; angle: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
      fillRule="evenodd"
      d="M0-5C3.2-3 3.2 3 0 5-3.2 3-3.2-3 0-5ZM-.3-3.4h.6l-.15 6.6h-.3Z"
    />
  );
}

/** Drawn on a 24-unit square, in the text colour. */
function Drawn({ month, maskId }: { month: number; maskId: string }) {
  switch (month) {
    case 3: // A shamrock, its stem coming up from below.
      return (
        <>
          {[0, 120, 240].map((a) => (
            <path key={a} transform={`rotate(${a} 12 12)`} d={LEAF} />
          ))}
          <path d="M12 13.5Q12.6 18 10.8 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 7: // A barbecue: a kettle grill on three legs, smoke rising off it.
      return (
        <>
          <path d="M3 11.5h18a9 7 0 0 1-18 0Z" />
          <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M2 10.2h20M8 17.6 5.6 22.4M16 17.6l2.4 4.8M12 18.6v3.8" />
          </g>
          <path
            d="M7.5 7.6c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.2M12 7.6c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.2M16.5 7.6c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      );
    case 8: // The beach: a palm tree on the sand, the sun, the waves.
      return (
        <>
          <circle cx="19" cy="5" r="2.6" />
          <path
            d="M9.8 20.5c.2-4.2 1-7.8 3-11"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path d="M12.8 9.5c-1.6-2.8-4.8-3.6-7.6-2.4 2.8.4 4.8 1.4 7.6 2.4Z" />
          <path d="M12.8 9.5c.6-3 3.6-4.6 6.6-3.8-2.6.8-4.4 2-6.6 3.8Z" />
          <path d="M12.8 9.5c-2.6-.6-5.4.8-6.4 3.4 2.2-1.6 4.2-2.6 6.4-3.4Z" />
          <path d="M12.8 9.5c2.4-.8 5.2.2 6.4 2.6-2.2-1.2-4.2-2-6.4-2.6Z" />
          <path d="M12.8 9.5c-.4-2.8-2.6-4.8-5-5.2 1.8 1.6 3.4 3.2 5 5.2Z" />
          <path d="M3 20.5c2-1.4 4.8-2 7-2s5 .6 7 2Z" />
          <path
            d="M2 23q2.5-1.6 5 0t5 0 5 0 5 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      );
    case 9: // Leaves falling.
      return (
        <>
          <Leaf x={8} y={6.5} scale={1} angle={-35} />
          <Leaf x={16.5} y={12} scale={0.85} angle={40} />
          <Leaf x={9} y={18.5} scale={0.75} angle={-70} />
          <path
            d="M14.5 4.5q1.5.5 2.5 2M4 12q.8 1.2.6 2.6M18 18.6q1 .8 1.2 2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray="1.2 1.6"
          />
        </>
      );
    case 10: // A jack-o'-lantern: the face is cut out of the pumpkin.
      return (
        <path
          fillRule="evenodd"
          d="M11 6.2V3.6c0-.7.5-1.2 1.2-1.2h1.6V4H13v2.2c-.3 0-.7-.1-1-.1s-.7 0-1 .1ZM12 6.2c-.9 0-1.6.2-2.2.5C8.8 6.2 7.6 6 6.4 6.5 3.6 7.6 2.4 10.4 2.4 13.4s1.5 6.6 5.5 7.1c1.4.2 2.8-.1 4.1-.5 1.3.4 2.7.7 4.1.5 4-.5 5.5-4.1 5.5-7.1s-1.2-5.8-4-6.9c-1.2-.5-2.4-.3-3.4.2-.6-.3-1.3-.5-2.2-.5ZM8.3 10.4l1.9 2.9H6.4Zm7.4 0 1.9 2.9h-3.8ZM6.6 15h10.8l-1.6 2.8-1.6-1.1-2.2 1.3-2.2-1.3-1.6 1.1Z"
        />
      );
    case 11: // A roast turkey on a platter, a drumstick up, with a gap around the leg and a line for the wing.
      return (
        <>
          <mask id={maskId}>
            <rect width="24" height="24" fill="#fff" />
            <path d="M12.6 13.2 17.6 8.8" stroke="#000" strokeWidth="6.2" strokeLinecap="round" />
            <circle cx="19.3" cy="7.4" r="3.1" fill="#000" />
            <path d="M6 13.6q3.2 2.2 6.6 1.2" fill="none" stroke="#000" strokeWidth="1.2" strokeLinecap="round" />
          </mask>
          <path
            mask={`url(#${maskId})`}
            d="M3.2 15.4c0-4 3.6-6.9 8.2-6.9 3.7 0 6.8 1.7 8 4.3.5 1.1.2 2.4-.7 3.2-1.3 1.2-3.4 1.8-7.4 1.8-4.8 0-8.1-.8-8.1-2.4Z"
          />
          <path d="M12.6 13.2 17.6 8.8" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="18.9" cy="7" r="1.5" />
          <circle cx="19.8" cy="8.5" r="1.5" />
          <g stroke="currentColor" strokeLinecap="round">
            <path d="M1.6 19.4h20.8" strokeWidth="1.8" />
            <path d="M5.5 21.8h13" strokeWidth="1.4" />
          </g>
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
