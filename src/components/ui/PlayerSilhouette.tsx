import JerseyArt from "./JerseyArt";
import { playerKit } from "@/domain/progression/jerseyKits";
import { JERSEY_PATH, jerseyColors } from "@/domain/players/jerseyColors";
import { jerseyArt } from "@/domain/players/jerseyDesigns";

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  /** As worn: 23, or "00" (see jerseyNumber). */
  number: number | string | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
  /** One of the team's other kits ("home", "alt") or colorways ("white"), or the usual jersey. */
  colorway?: string;
  /** The season he wore it (its end year): picks the team's look of that era (src/domain/players/jerseyEras.ts). */
  season?: number;
  /**
   * On a dark disc, for a GM's jersey (their avatar and the jerseys they pick it from). A player's jersey has none
   * and fills its box: on a court, a disc behind every row read as a black circle.
   */
  disc?: boolean;
  /** Big enough for the team's lettering (the up-for-bid card): the arched team name over the number. */
  lettered?: boolean;
}

/** A number's outline color: the first of these that isn't the number's own color (white failing that). */
function outlineFor(number: string, candidates: (string | undefined)[]): string {
  const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
  return candidates.find((c): c is string => !!c && !same(c, number)) ?? "#FFFFFF";
}

/**
 * Team-colored jersey with the player's number, used in place of a player
 * photo. Flat shapes only, so it stays legible from 32px on a profile row up
 * to 96px on the draft card.
 */
export default function PlayerSilhouette({
  teams,
  number,
  name,
  className = "",
  colorway,
  season,
  disc,
  lettered = false,
}: PlayerSilhouetteProps) {
  // One of his team's real kits of that season (src/domain/progression/jerseyKits playerKit), the same one every time.
  const label = number === undefined ? "" : String(number);
  const kit = !colorway && !disc ? playerKit(teams?.[0], season, `${name ?? ""}|${season ?? ""}`) : null;
  if (kit) {
    return (
      <JerseyArt
        kit={kit}
        number={label}
        plain={!lettered}
        className={`relative shrink-0 ${className}`}
        label={name ? `${name}${label ? `, number ${label}` : ""}` : "Player"}
      />
    );
  }
  const look = jerseyColors(teams, name, colorway, season);
  const { body, trim, number: numberColor, inner, detail } = look;
  // Every number gets a thin outline: the design's own, or whichever of its colors stands apart from the number.
  const numberOutline = look.numberOutline ?? outlineFor(numberColor, [inner, trim, body]);
  const art = jerseyArt(detail);
  const team = (teams?.[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  // Ids for the clips and gradients: the same jersey always draws the same defs.
  const artId =
    (art.shapes.length > 0 || art.fade) &&
    `jersey-${team}${colorway ? `-${colorway}` : ""}${season ? `-${season}` : ""}`;

  return (
    <div
      className={`relative shrink-0 ${disc ? "overflow-hidden rounded-full border border-white/10 bg-background" : ""} ${className}`}
    >
      <svg
        // Without the disc, framed close round the jersey (its trim included), so it fills the box.
        viewBox={disc ? "0 0 100 100" : "8 6 84 92"}
        overflow="visible"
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
        <g transform={disc ? "translate(50 52) scale(0.82) translate(-50 -50)" : undefined}>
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
              strokeWidth={3.2}
              strokeLinejoin="round"
              paintOrder="stroke"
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
