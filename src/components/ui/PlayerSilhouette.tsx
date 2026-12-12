import { JERSEY_PATH, jerseyColors } from "@/domain/players/jerseyColors";
import { jerseyArt } from "@/domain/players/jerseyDesigns";

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  /** As worn: 23, or "00" (see jerseyNumber). */
  number: number | string | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
  /** A jersey's tier past I: "shine" (II) sweeps a white light across it, "holo" (III) a rainbow sheen. */
  foil?: "shine" | "holo";
}

/** The light that sweeps across a jersey: white, or a holo card's rainbow. */
const FOIL_STOPS: Record<"shine" | "holo", [string, string, number][]> = {
  shine: [
    ["0", "#FFFFFF", 0],
    ["0.5", "#FFFFFF", 0.75],
    ["1", "#FFFFFF", 0],
  ],
  holo: [
    ["0", "#FF5C8A", 0],
    ["0.2", "#FF5C8A", 0.6],
    ["0.4", "#FFD84D", 0.6],
    ["0.6", "#4DFFB8", 0.6],
    ["0.8", "#4DB8FF", 0.6],
    ["1", "#B84DFF", 0],
  ],
};

/**
 * Team-colored jersey with the player's number, used in place of a player
 * photo. Flat shapes only, so it stays legible from 32px on a profile row up
 * to 96px on the draft card.
 */
export default function PlayerSilhouette({ teams, number, name, className = "", foil }: PlayerSilhouetteProps) {
  const { body, trim, number: numberColor, inner, detail, numberOutline } = jerseyColors(teams, name);
  const art = jerseyArt(detail);
  const label = number === undefined ? "" : String(number);
  const team = (teams?.[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  // Ids for the clips and gradients: the same jersey always draws the same defs.
  const foilId = foil && `foil-${foil}-${label}-${team}`;
  const artId = (art.shapes.length > 0 || art.fade) && `jersey-${team}`;

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-white/10 bg-background ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        role="img"
        aria-label={name ? `${name}${number === undefined ? "" : `, number ${number}`}` : "Player"}
      >
        {artId && (
          <defs>
            <clipPath id={`${artId}-clip`}>
              <path d={JERSEY_PATH} />
            </clipPath>
            {art.fade && (
              <linearGradient id={`${artId}-fade`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={art.fade.start} stopColor={art.fade.from} />
                <stop offset={art.fade.end} stopColor={art.fade.to} />
              </linearGradient>
            )}
          </defs>
        )}
        {foilId && (
          <defs>
            <clipPath id={`${foilId}-clip`}>
              <path d={JERSEY_PATH} />
            </clipPath>
            <linearGradient id={`${foilId}-light`} x1="0" y1="0" x2="1" y2="0.35">
              {FOIL_STOPS[foil!].map(([offset, color, opacity]) => (
                <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
              ))}
            </linearGradient>
          </defs>
        )}
        <g transform="translate(50 52) scale(0.82) translate(-50 -50)">
          <path d={JERSEY_PATH} fill={body} />
          {artId && (
            <g clipPath={`url(#${artId}-clip)`}>
              {art.fade && <rect width="100" height="100" fill={`url(#${artId}-fade)`} />}
              {art.shapes.map((s, i) => (
                <path
                  key={i}
                  d={s.d}
                  fill={s.fill ?? "none"}
                  stroke={s.stroke}
                  strokeWidth={s.strokeWidth}
                  opacity={s.opacity}
                />
              ))}
            </g>
          )}
          <path d={JERSEY_PATH} fill="none" stroke={trim} strokeWidth={inner ? "5" : "3.5"} strokeLinejoin="round" />
          {inner && <path d={JERSEY_PATH} fill="none" stroke={inner} strokeWidth="1.8" strokeLinejoin="round" />}
          {/* Side panel stripes, on jerseys without a detail of their own */}
          {art.sideLines && (
            <path d="M24 46 L24 86 M76 46 L76 86" stroke={inner ?? trim} strokeWidth="2" opacity="0.6" />
          )}
          {label && (
            <text
              x="50"
              y="60"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={label.length > 1 ? 30 : 34}
              fontWeight="900"
              fill={numberColor}
              stroke={numberOutline}
              strokeWidth={numberOutline ? 5 : undefined}
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{ fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" }}
            >
              {label}
            </text>
          )}
          {foilId && (
            <g clipPath={`url(#${foilId}-clip)`}>
              <rect
                className={foil === "holo" ? "cosmetic-foil-holo" : "cosmetic-foil"}
                x={foil === "holo" ? -60 : -40}
                y="0"
                width={foil === "holo" ? 60 : 40}
                height="100"
                fill={`url(#${foilId}-light)`}
              />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
