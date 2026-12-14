import { JERSEY_PATH, jerseyColors } from "@/domain/players/jerseyColors";
import { jerseyArt } from "@/domain/players/jerseyDesigns";
import type { JerseyFoil } from "@/domain/progression/cosmeticTiers";

/** Where a tier V jersey's sparkles twinkle in and out: four-pointed stars around the number. */
const GLINTS: [number, number, number][] = [
  [30, 36, 0],
  [70, 44, 0.4],
  [36, 78, 0.8],
  [66, 80, 1.2],
  [50, 28, 1.6],
  [24, 60, 2.0],
];
/** The sparkles' color, the sheen's own (a prism's go round its colors). */
const SPARKLE: Record<JerseyFoil, string[]> = {
  silver: ["#F8FAFC"],
  gold: ["#FFE89A"],
  platinum: ["#F5F3FF"],
  diamond: ["#DDF7FF"],
  prism: ["#FF8FB0", "#FFE680", "#7DFFD0", "#7DCBFF", "#D38CFF"],
};
const glint = (x: number, y: number) =>
  `M${x} ${y - 5} L${x + 1.4} ${y - 1.4} L${x + 5} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 5} L${x - 1.4} ${y + 1.4} L${x - 5} ${y} L${x - 1.4} ${y - 1.4} Z`;

interface PlayerSilhouetteProps {
  teams: string[] | undefined;
  /** As worn: 23, or "00" (see jerseyNumber). */
  number: number | string | undefined;
  name?: string;
  /** Tailwind sizing for the square frame, e.g. "h-24 w-24". */
  className?: string;
  /** A jersey's tier past I (jerseyFoil): a silver (II) or gold (III) sheen sweeps across it, then from IV its
   *  group's: platinum, diamond, or a prism's rainbow. */
  foil?: JerseyFoil;
  /** Tier V: sparkles of the sheen's color twinkle in and out. */
  sparkles?: boolean;
  /** One of the team's other kits ("home", "alt") or colorways ("white"), or the usual jersey. */
  colorway?: string;
  /** The season he wore it (its end year): picks the team's look of that era (src/domain/players/jerseyEras.ts). */
  season?: number;
  /**
   * On a dark disc, for a GM's jersey (their avatar and the jerseys they pick it from). A player's jersey has none
   * and fills its box: on a court, a disc behind every row read as a black circle.
   */
  disc?: boolean;
}

/** The light that sweeps across a jersey: silver, gold, icy, or a prism's rainbow. */
const FOIL_STOPS: Record<JerseyFoil, [string, string, number][]> = {
  silver: [
    ["0", "#94A3B8", 0],
    ["0.35", "#CBD5E1", 0.7],
    ["0.5", "#F8FAFC", 0.9],
    ["0.65", "#94A3B8", 0.7],
    ["1", "#94A3B8", 0],
  ],
  gold: [
    ["0", "#FFD54A", 0],
    ["0.35", "#FFE89A", 0.7],
    ["0.5", "#FFF6D6", 0.9],
    ["0.65", "#F5B800", 0.7],
    ["1", "#F5B800", 0],
  ],
  platinum: [
    ["0", "#E9E5FF", 0],
    ["0.3", "#F1EEFF", 0.8],
    ["0.5", "#FFFFFF", 1],
    ["0.7", "#D9D4F5", 0.8],
    ["1", "#D9D4F5", 0],
  ],
  diamond: [
    ["0", "#BFEFFF", 0],
    ["0.35", "#DDF7FF", 0.75],
    ["0.5", "#FFFFFF", 0.95],
    ["0.65", "#A8E4FF", 0.75],
    ["1", "#A8E4FF", 0],
  ],
  prism: [
    ["0", "#FF5C8A", 0],
    ["0.2", "#FF5C8A", 0.6],
    ["0.4", "#FFD84D", 0.6],
    ["0.6", "#4DFFB8", 0.6],
    ["0.8", "#4DB8FF", 0.6],
    ["1", "#B84DFF", 0],
  ],
};

/** A number's outline color: the first of these that isn't the number's own color (white failing that). */
function outlineFor(number: string, candidates: (string | undefined)[]): string {
  const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
  return candidates.find((c): c is string => !!c && !same(c, number)) ?? "#FFFFFF";
}

/** The edge each metal sheen draws round the jersey. */
const EDGE: Record<Exclude<JerseyFoil, "prism">, string> = {
  silver: "#CBD5E1",
  gold: "#F5C542",
  platinum: "#E4E0FF",
  diamond: "#BDEBFF",
};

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
  foil,
  sparkles,
  colorway,
  season,
  disc,
}: PlayerSilhouetteProps) {
  const look = jerseyColors(teams, name, colorway, season);
  const { body, trim, number: numberColor, inner, detail } = look;
  // Every number gets a thin outline: the design's own, or whichever of its colors stands apart from the number.
  const numberOutline = look.numberOutline ?? outlineFor(numberColor, [inner, trim, body]);
  const art = jerseyArt(detail);
  const label = number === undefined ? "" : String(number);
  const team = (teams?.[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  // Ids for the clips and gradients: the same jersey always draws the same defs.
  const foilId = foil && `foil-${foil}-${label}-${team}${colorway ? `-${colorway}` : ""}`;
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
          {foilId && (
            <g clipPath={`url(#${foilId}-clip)`}>
              <rect
                className={foil === "prism" ? "cosmetic-foil-holo" : "cosmetic-foil"}
                x={foil === "prism" ? -60 : -40}
                y="0"
                width={foil === "prism" ? 60 : 40}
                height="100"
                fill={`url(#${foilId}-light)`}
              />
            </g>
          )}
          {/* Every sheen but the prism gets an edge of its metal. */}
          {foil && foil !== "prism" && (
            <path d={JERSEY_PATH} fill="none" stroke={EDGE[foil]} strokeWidth="2" strokeLinejoin="round" />
          )}
          {foil &&
            sparkles &&
            GLINTS.map(([x, y, delay], i) => (
              <path
                key={`${x}-${y}`}
                d={glint(x, y)}
                fill={SPARKLE[foil][i % SPARKLE[foil].length]}
                className="cosmetic-glint"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
        </g>
      </svg>
    </div>
  );
}
