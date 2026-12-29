import Icon, { type IconName } from "@/components/ui/Icon";

/**
 * A Franchise month's own icon, like a daily pool's (ThemeMark): January's snowflake, February's heart … October's
 * jack-o'-lantern, November's turkey, December's tree. Material Symbols where one fits; the rest are drawn here in the
 * same style, 1em square in the text colour.
 */
const MATERIAL: Partial<Record<number, IconName>> = {
  1: "ac_unit",
  2: "favorite",
  4: "umbrella",
  5: "local_florist",
  6: "icecream",
  7: "celebration",
  8: "beach_access",
  9: "school",
};

/** Drawn on a 24-unit square, in the text colour. */
function Drawn({ month }: { month: number }) {
  switch (month) {
    case 3: // A four-leaf clover.
      return (
        <>
          <circle cx="8.3" cy="8.3" r="3.7" />
          <circle cx="15.7" cy="8.3" r="3.7" />
          <circle cx="8.3" cy="15.7" r="3.7" />
          <circle cx="15.7" cy="15.7" r="3.7" />
          <path d="M14.5 14.5 20 21.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 10: // A jack-o'-lantern: the face is cut out of the pumpkin.
      return (
        <path
          fillRule="evenodd"
          d="M11 6.2V3.6c0-.7.5-1.2 1.2-1.2h1.6V4H13v2.2c-.3 0-.7-.1-1-.1s-.7 0-1 .1ZM12 6.2c-.9 0-1.6.2-2.2.5C8.8 6.2 7.6 6 6.4 6.5 3.6 7.6 2.4 10.4 2.4 13.4s1.5 6.6 5.5 7.1c1.4.2 2.8-.1 4.1-.5 1.3.4 2.7.7 4.1.5 4-.5 5.5-4.1 5.5-7.1s-1.2-5.8-4-6.9c-1.2-.5-2.4-.3-3.4.2-.6-.3-1.3-.5-2.2-.5ZM8.3 10.4l1.9 2.9H6.4Zm7.4 0 1.9 2.9h-3.8ZM6.6 15h10.8l-1.6 2.8-1.6-1.1-2.2 1.3-2.2-1.3-1.6 1.1Z"
        />
      );
    case 11: // A turkey: tail feathers fanned behind its body and head.
      return (
        <>
          <g fill="none" stroke="currentColor" strokeWidth="1.8">
            {[-64, -32, 0, 32, 64].map((a) => (
              <ellipse key={a} cx="12" cy="7.6" rx="2.3" ry="4.4" transform={`rotate(${a} 12 13.5)`} />
            ))}
          </g>
          <circle cx="12" cy="15.4" r="4.4" />
          <circle cx="12" cy="10.2" r="2.3" />
          <path d="M12 11.4 13.4 12.6 12 13.4Z" />
          <path d="M10.3 19.6 9.6 22M13.7 19.6l.7 2.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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
      <Drawn month={m} />
    </svg>
  );
}
