import { JERSEY_PATH, jerseyColors } from "@/domain/players/jerseyColors";

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  /** As worn: 23, or "00" (see jerseyNumber). */
  number: number | string | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
}

/**
 * Team-colored jersey with the player's number, used in place of a player
 * photo. Flat shapes only, so it stays legible from 32px on a profile row up
 * to 96px on the draft card.
 */
export default function PlayerSilhouette({ teams, number, name, className = "" }: PlayerSilhouetteProps) {
  const { body, trim, number: numberColor, inner } = jerseyColors(teams, name);
  const label = number === undefined ? "" : String(number);

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-white/10 bg-background ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        role="img"
        aria-label={name ? `${name}${number === undefined ? "" : `, number ${number}`}` : "Player"}
      >
        <g transform="translate(50 52) scale(0.82) translate(-50 -50)">
          <path d={JERSEY_PATH} fill={body} stroke={trim} strokeWidth={inner ? "5" : "3.5"} strokeLinejoin="round" />
          {inner && <path d={JERSEY_PATH} fill="none" stroke={inner} strokeWidth="1.8" strokeLinejoin="round" />}
          {/* Side panel stripes */}
          <path d="M24 46 L24 86 M76 46 L76 86" stroke={inner ?? trim} strokeWidth="2" opacity="0.6" />
          {label && (
            <text
              x="50"
              y="60"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={label.length > 1 ? 30 : 34}
              fontWeight="900"
              fill={numberColor}
              style={{ fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" }}
            >
              {label}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}
